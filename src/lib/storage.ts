/**
 * Storage utility for managing site data (events, reflections, gallery)
 * Supports multiple backends: Firebase Firestore, API endpoints, and localStorage
 * Provides real-time synchronization across tabs and users
 */

/** Valid JSON data types that can be stored */
export type JsonName = 'events' | 'reflections' | 'gallery' | 'gallery-images' | 'gallery-albums' | 'roster';

import { IS_FIREBASE_CONFIGURED, db } from './firebase';
import { doc, getDoc, setDoc, serverTimestamp, collection, getDocs, writeBatch, onSnapshot, deleteField, type DocumentSnapshot, type DocumentData } from 'firebase/firestore';

// Lightweight cross-tab/channel notification so UIs refresh immediately
const VERSION_KEY = (name: JsonName) => `site-data:version:${name}` as const;
const CHANNEL_NAME = 'site-data';
const LOCAL_KEY = (name: JsonName) => `site-data:${name}` as const;

const hasId = (item: unknown): item is { id: string } =>
  typeof (item as { id?: unknown } | null)?.id === 'string' && (item as { id: string }).id !== '';

/**
 * A list saved before items moved to the `items` sub-collection lives in the
 * parent doc's `value`. saveItem/deleteItem merge into that doc, so a dataset
 * can hold both: the old list in `value` and newer items in the
 * sub-collection. Every reader must see the same union of the two, or the
 * public page and the admin page show different lists (this happened to the
 * gallery). An item in the sub-collection wins over an old copy with its id.
 */
function mergeLegacy<T>(items: unknown[], legacy: unknown): T {
  if (!Array.isArray(legacy) || legacy.length === 0) return items as unknown as T;
  const ids = new Set(items.filter(hasId).map((i) => i.id));
  return [...items, ...legacy.filter((i) => !hasId(i) || !ids.has(i.id))] as unknown as T;
}

/**
 * Moves an old `value` list into the sub-collection, so that edits and
 * deletes made one item at a time apply to every item. Items without an id
 * cannot become sub-collection docs, so they stay in `value` (and are still
 * read through mergeLegacy). Runs before saveItem/deleteItem; a no-op once done.
 */
async function migrateLegacyList(name: JsonName): Promise<void> {
  if (!db) return;
  const parentRef = doc(db, 'site-data', name);
  const parent = await getDoc(parentRef);
  const legacy = (parent.data() as { value?: unknown } | undefined)?.value;
  if (!Array.isArray(legacy)) return;

  const colRef = collection(db, 'site-data', name, 'items');
  const existing = new Set((await getDocs(colRef)).docs.map((d) => d.id));
  const toMove = legacy.filter((i): i is { id: string } => hasId(i) && !i.id.includes('/') && !existing.has(i.id));
  const toKeep = legacy.filter((i) => !hasId(i) || i.id.includes('/'));
  if (toMove.length === 0 && toKeep.length === legacy.length) return;

  // Firestore batches hold at most 500 writes; the parent update goes in the last one.
  const CHUNK = 400;
  for (let start = 0; start < toMove.length || start === 0; start += CHUNK) {
    const batch = writeBatch(db);
    for (const item of toMove.slice(start, start + CHUNK)) batch.set(doc(colRef, item.id), item);
    if (start + CHUNK >= toMove.length) {
      batch.set(parentRef, {
        value: toKeep.length > 0 ? toKeep : deleteField(),
        type: 'collection',
        updatedAt: serverTimestamp(),
      }, { merge: true });
    }
    await batch.commit();
  }
}

/**
 * Fetch JSON data from storage
 * Tries Firebase Firestore first (supporting sub-collections for large data), falls back to API, then localStorage
 * 
 * @template T - Type of data being retrieved
 * @param name - Name of the data collection to fetch
 * @returns Promise resolving to the data (empty array if not found)
 * 
 * @example
 * const events = await getJson<Event[]>('events');
 */
export async function getJson<T = unknown>(name: JsonName): Promise<T> {
  // Prefer Firebase Firestore if configured
  if (IS_FIREBASE_CONFIGURED && db) {
    try {
      // Items live in the sub-collection; an older list may still sit in the
      // parent doc's `value`. Read both and merge (see mergeLegacy).
      const colRef = collection(db, 'site-data', name, 'items');
      const ref = doc(db, 'site-data', name);
      const [snap, docSnap] = await Promise.all([getDocs(colRef), getDoc(ref)]);
      const legacy = (docSnap.data() as { value?: unknown } | undefined)?.value;

      if (!snap.empty) return mergeLegacy<T>(snap.docs.map((d) => d.data()), legacy);
      return (legacy ?? ([] as unknown)) as T;
    } catch {
      // fall through to API/local
    }
  }
  // Try shared serverless storage first
  try {
    const v = (() => { try { return localStorage.getItem(VERSION_KEY(name)) || ''; } catch { return ''; } })();
    const res = await fetch(`/api/site-data/${name}${v ? `?v=${encodeURIComponent(v)}` : ''}`, { cache: 'no-store' });
    if (res.ok) return await res.json();
  } catch { /* ignore */ }
  // Fallback to localStorage-only
  try {
    const raw = localStorage.getItem(LOCAL_KEY(name));
    if (!raw) return ([] as unknown) as T;
    return JSON.parse(raw) as T;
  } catch {
    return ([] as unknown) as T;
  }
}

/**
 * Save JSON data to storage
 * Saves to Firebase Firestore if configured, otherwise falls back to API or localStorage
 * Automatically notifies other tabs and users of the update
 * 
 * @param name - Name of the data collection to save
 * @param data - Data to save (will be JSON stringified if needed)
 * 
 * @example
 * await saveJson('events', updatedEvents);
 */
export async function saveJson(name: JsonName, data: unknown): Promise<void> {
  const json = typeof data === 'string' ? data : JSON.stringify(data);
  // Prefer Firebase Firestore if configured
  if (IS_FIREBASE_CONFIGURED && db) {
    try {
      // Check if data is an array (candidates for sub-collection split)
      if (Array.isArray(data)) {
        const batch = writeBatch(db);
        const colRef = collection(db, 'site-data', name, 'items');
        
        // 1. Get existing docs to identify deletions
        const existingSnap = await getDocs(colRef);
        const existingDataMap = new Map();
        existingSnap.docs.forEach(d => existingDataMap.set(d.id, d.data()));

        const newIds = new Set();
        let operationsCount = 0;
        
        // 2. Set/Update new items
        // We assume items have an 'id' field, if not, we generate one or skip
        for (const item of data) {
           const id = (item as { id?: string }).id;
           if (id) {
               newIds.add(id);
               const existingItem = existingDataMap.get(id);
               
               // Only update if item has changed
               // Simple JSON stringify comparison is usually sufficient for our use case
               // This prevents writing unchanged documents and exhausting write limits
               if (!existingItem || JSON.stringify(existingItem) !== JSON.stringify(item)) {
                   const docRef = doc(colRef, id);
                   batch.set(docRef, item);
                   operationsCount++;
               }
           }
        }
        
        // 3. Delete removed items
        for (const [id] of existingDataMap) {
            if (!newIds.has(id)) {
                batch.delete(doc(colRef, id));
                operationsCount++;
            }
        }
        
        // 4. Update parent doc timestamp for listeners
        if (operationsCount > 0) {
            const parentRef = doc(db, 'site-data', name);
            batch.set(parentRef, { updatedAt: serverTimestamp(), type: 'collection' });
            await batch.commit();
        }
      } else {
          // Single document save (legacy/small data)
          const ref = doc(db, 'site-data', name);
          await setDoc(ref, { value: JSON.parse(json), updatedAt: serverTimestamp() });
      }

      announceJsonUpdate(name);
      return;
    } catch (err) {
      console.error(`Firestore save error for ${name}:`, err);
      if ((err as { code?: string }).code === 'permission-denied') {
          alert('Error: Permission denied. You must be logged in as an admin to save changes.');
          throw err;
      }
    }
  } else {
    console.warn('Firebase not configured or db not initialized. Falling back to API/Local.');
  }
  // Try shared API first
  try {
    const res = await fetch(`/api/site-data/${name}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: json });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch {
    // Fallback to localStorage
    try { localStorage.setItem(LOCAL_KEY(name), json); } catch { /* ignore */ }
  }
  announceJsonUpdate(name);
}

/**
 * Save a single item to a collection
 * More efficient than saving the entire collection when only one item changes
 * 
 * @param name - Name of the data collection
 * @param item - Item to save (must have an id)
 */
export async function saveItem<T extends { id: string }>(name: JsonName, item: T): Promise<void> {
  if (IS_FIREBASE_CONFIGURED && db) {
    try {
      await migrateLegacyList(name);
      const colRef = collection(db, 'site-data', name, 'items');
      const docRef = doc(colRef, item.id);
      await setDoc(docRef, item);
      
      // Update parent timestamp
      const parentRef = doc(db, 'site-data', name);
      await setDoc(parentRef, { updatedAt: serverTimestamp(), type: 'collection' }, { merge: true });
      
      announceJsonUpdate(name);
      return;
    } catch (err) {
      console.error(`Firestore saveItem error for ${name}/${item.id}:`, err);
      throw err;
    }
  }
  
  // Fallback to full save
  const items = await getJson<T[]>(name);
  const index = items.findIndex((i) => i.id === item.id);
  if (index >= 0) {
    items[index] = item;
  } else {
    items.push(item);
  }
  await saveJson(name, items);
}

/**
 * Delete a single item from a collection
 * More efficient than saving the entire collection
 * 
 * @param name - Name of the data collection
 * @param id - ID of the item to delete
 */
export async function deleteItem(name: JsonName, id: string): Promise<void> {
  if (IS_FIREBASE_CONFIGURED && db) {
    try {
      await migrateLegacyList(name);
      const colRef = collection(db, 'site-data', name, 'items');
      const docRef = doc(colRef, id);
      await import('firebase/firestore').then(m => m.deleteDoc(docRef));
      
      // Update parent timestamp
      const parentRef = doc(db, 'site-data', name);
      await setDoc(parentRef, { updatedAt: serverTimestamp(), type: 'collection' }, { merge: true });
      
      announceJsonUpdate(name);
      return;
    } catch (err) {
      console.error(`Firestore deleteItem error for ${name}/${id}:`, err);
      throw err;
    }
  }
  
  // Fallback to full save
  const items = await getJson<Array<{ id: string }>>(name);
  const filtered = items.filter((i) => i.id !== id);
  await saveJson(name, filtered);
}

/**
 * Notify all listeners that data has been updated
 * Uses localStorage events for cross-tab sync and BroadcastChannel for same-tab
 * 
 * @param name - Name of the data collection that was updated
 */
export function announceJsonUpdate(name: JsonName): void {
  try {
    const ts = Date.now().toString();
    // Update version in localStorage (triggers storage events in other tabs)
    localStorage.setItem(VERSION_KEY(name), ts);
    // BroadcastChannel for same-tab single-page listeners
    try {
      const bc = new BroadcastChannel(CHANNEL_NAME);
      bc.postMessage({ type: 'updated', name, ts });
      bc.close();
    } catch {
      // Ignore if BroadcastChannel unsupported (Safari private mode, etc.)
    }
  } catch {
    // Access to localStorage may fail in some embeds; ignore
  }
}

/**
 * Subscribe to real-time updates of JSON data
 * Automatically refreshes when data changes via Firebase, storage events, or periodic polling
 * 
 * @template T - Type of data being subscribed to
 * @param name - Name of the data collection to subscribe to
 * @param callback - Function called with new data when updates occur
 * @param onError - Optional error handler
 * @returns Unsubscribe function to stop listening
 * 
 * @example
 * const unsubscribe = subscribeJson<Event[]>('events', (events) => {
 *   setEvents(events);
 * });
 * // Later: unsubscribe();
 */
export function subscribeJson<T = unknown>(
  name: JsonName,
  callback: (data: T) => void,
  onError?: (err: unknown) => void,
): () => void {
  let active = true;
  // Bumped by every load and every live snapshot so a slow load can't overwrite newer data.
  let seq = 0;

  const load = async () => {
    const mySeq = ++seq;
    try {
      const data = await getJson<T>(name);
      if (active && mySeq === seq) callback(data);
    } catch (err) {
      console.error('subscribeJson load error:', err);
      onError?.(err);
    }
  };

  // Initial fetch
  void load();

  // If Firebase configured, live-listen to both collection-backed data and legacy single-doc data.
  let unsubscribeFirestoreDoc: (() => void) | null = null;
  let unsubscribeFirestoreCollection: (() => void) | null = null;
  if (IS_FIREBASE_CONFIGURED && db) {
    // Latest state of both listeners. A dataset can hold items in the
    // sub-collection and an older list in the parent doc's `value` at once;
    // emit the same merge getJson returns (see mergeLegacy), never one half.
    let colItems: unknown[] = [];
    let legacy: unknown = undefined;
    let isCollection = false;
    let colLoaded = false;
    let docLoaded = false;

    const emit = () => {
      // Wait for both first snapshots, so the page doesn't flash half a list.
      if (!active || !colLoaded || !docLoaded) return;
      if (colItems.length > 0) {
        seq++;
        callback(mergeLegacy<T>(colItems, legacy));
      } else if (legacy !== undefined) {
        seq++;
        callback(legacy as T);
      } else if (isCollection) {
        // Only emit an empty list when we know this dataset uses collection storage.
        seq++;
        callback([] as unknown as T);
      }
    };

    try {
      const colRef = collection(db, 'site-data', name, 'items');
      unsubscribeFirestoreCollection = onSnapshot(colRef, (snap) => {
        colItems = snap.docs.map((d) => d.data());
        colLoaded = true;
        emit();
      }, (err) => {
        console.error('Firestore collection subscribe error:', err);
        onError?.(err);
      });

      const ref = doc(db, 'site-data', name);
      unsubscribeFirestoreDoc = onSnapshot(ref, (snap: DocumentSnapshot<DocumentData>) => {
        const data = snap.data() as { value?: unknown; type?: string } | undefined;
        legacy = data?.value;
        // Collection mode stores items in a sub-collection and only metadata on the parent doc.
        isCollection = data?.type === 'collection';
        docLoaded = true;
        emit();
      }, (err) => {
        console.error('Firestore document subscribe error:', err);
        onError?.(err);
      });
    } catch (err) {
      console.error('Firestore subscribe error:', err);
    }
  }

  // Listen for cross-tab updates via storage events
  const storageHandler = (e: StorageEvent) => {
    if (!e.key || e.key !== VERSION_KEY(name)) return;
    void load();
  };
  window.addEventListener('storage', storageHandler);

  // Listen for same-tab updates via BroadcastChannel
  let bc: BroadcastChannel | null = null;
  try {
    bc = new BroadcastChannel(CHANNEL_NAME);
    bc.onmessage = (msg: MessageEvent) => {
      const data = msg.data as { type?: string; name?: JsonName };
      if (data?.type === 'updated' && data?.name === name) {
        void load();
      }
    };
  } catch {
    // ignore if unsupported
  }

  // Periodic refresh (every 30s) only when there are no live Firestore listeners
  const interval = IS_FIREBASE_CONFIGURED && db
    ? undefined
    : window.setInterval(() => void load(), 30_000);

  return () => {
    active = false;
    window.removeEventListener('storage', storageHandler);
    if (bc) {
      try { bc.close(); } catch { /* ignore close errors */ void 0; }
    }
    if (interval !== undefined) window.clearInterval(interval);
    if (unsubscribeFirestoreDoc) {
      try { unsubscribeFirestoreDoc(); } catch { /* ignore */ }
    }
    if (unsubscribeFirestoreCollection) {
      try { unsubscribeFirestoreCollection(); } catch { /* ignore */ }
    }
  };
}
