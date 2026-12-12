import { parseEventTime } from './timezone';

/**
 * Plain text from saved rich-text HTML, for previews and meta descriptions.
 * Keeps a space where a paragraph, line break or list item ended, so
 * "…11.</p><p>Bài đọc II…" reads "…11. Bài đọc II…", not "…11.Bài đọc II…".
 * DOMParser builds an inert document: nothing in the HTML loads or runs.
 */
export function htmlToText(html: string | undefined): string {
  if (!html) return '';
  const spaced = html.replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/blockquote|\/tr|\/td)\b[^>]*>/gi, '$& ');
  const doc = new DOMParser().parseFromString(spaced, 'text/html');
  return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
}

/**
 * An event's time as people say it: "5 giờ chiều", "10 giờ 30 sáng" in
 * Vietnamese, "5:00 pm" in English — matching CHURCH_INFO.MASS_START.
 * Admins type times like "5:00 PM"; anything unrecognised is shown as typed.
 */
export function formatEventTime(time: string | undefined, language: 'vi' | 'en'): string {
  const raw = (time || '').trim();
  if (!/^\d{1,2}:\d{2}(\s*(AM|PM))?$/i.test(raw)) return raw;
  const { hours, minutes } = parseEventTime(raw.toUpperCase());
  const mm = String(minutes).padStart(2, '0');

  if (language === 'en') return `${hours % 12 || 12}:${mm} ${hours < 12 ? 'am' : 'pm'}`;

  const period = hours < 11 ? 'sáng' : hours < 13 ? 'trưa' : hours < 18 ? 'chiều' : 'tối';
  const h = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
  return `${h} giờ${minutes ? ` ${minutes}` : ''} ${period}`;
}

/**
 * Lists show a place briefly: most events are at the church, whose full
 * street address would repeat on every row. The event page keeps it in full.
 */
export function shortLocation(location: string | undefined, churchName: string): string {
  const place = (location || '').trim();
  return /\bSt\.?\s*Clare\b/i.test(place) && /Woodhouse\s+Gr/i.test(place) ? churchName : place;
}

/**
 * Event and post texts often open by repeating their title; previews skip it.
 * Case and dash style (– or -) may differ between the title and the text.
 */
export function withoutLeadingTitle(text: string, title: string | undefined): string {
  const head = (title || '').trim().replace(/\s+/g, ' ');
  // Each replacement keeps the length, so a match on the normalised text
  // cuts the original at the same place.
  const norm = (s: string) => s.toLocaleUpperCase('vi').replace(/[–—]/g, '-');
  if (!head || !norm(text).startsWith(norm(head))) return text;
  return text.slice(head.length).replace(/^[\s.:–-]+/, '');
}

// Posts often open with the Sunday's readings ("Is 55,6-9; Pl 1,20c-24,27a;
// Mt 20,1-16a"). Split them off so the teaser starts with prose and the
// readings get their own line.
const READINGS = /^((?:\d\s?)?[A-ZĐ][\p{L}]{0,3}\.?\s\d+[,:][\d\w,.:\-–]+;?\s*)+/u;
// Others label them: "Bài đọc I: Is 40:1-5.9-11. - Bài đọc II: 2 Pr 3:8-14.
// - Bài Tin Mừng: Mc 1:1-8." One label and reference at a time.
const LABELLED_READING = /^[\s.\-–]*(?:Bài đọc (?:I{1,3}|[123])|Bài Tin Mừng|Tin Mừng)\s*:\s*((?:\d\s?)?[A-ZĐ][\p{L}]{0,3}\.?\s?\d+[,:][\d,.:\-–a-e]*\d[a-e]?)/u;
export const splitReadings = (text: string) => {
  const match = text.match(READINGS);
  if (match) return { readings: match[0].trim().replace(/;$/, '').split(/;\s*/).join(' · '), excerpt: text.slice(match[0].length).trim() };
  const refs: string[] = [];
  let rest = text;
  for (let m = rest.match(LABELLED_READING); m; m = rest.match(LABELLED_READING)) {
    refs.push(m[1]);
    rest = rest.slice(m[0].length);
  }
  return { readings: refs.join(' · '), excerpt: refs.length ? rest.replace(/^[\s.\-–]+/, '') : text };
};


// Photo names were once saved straight from the file name ("Lễ Giáng Sinh.webp").
// Show them without the file ending, on the public page and in admin alike.
export function photoName(name: string | undefined): string {
  return (name || '').trim().replace(/\.(jpe?g|png|webp|gif|heic|heif|avif)$/i, '');
}
