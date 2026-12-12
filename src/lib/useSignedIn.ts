import { useEffect, useState } from 'react';
import { IS_FIREBASE_CONFIGURED, onAuthStateChanged } from './firebase';

// Whether an admin is signed in: null until Firebase has said, then true or
// false. Public pages use it to show drafts to admins as a preview.
// Without Firebase (local test mode) the content only lives in this
// browser's storage, so drafts are shown there too.
export function useSignedIn(): boolean | null {
  const [signedIn, setSignedIn] = useState<boolean | null>(IS_FIREBASE_CONFIGURED ? null : true);
  useEffect(() => {
    if (!IS_FIREBASE_CONFIGURED) return;
    return onAuthStateChanged((u) => setSignedIn(!!u));
  }, []);
  return signedIn;
}
