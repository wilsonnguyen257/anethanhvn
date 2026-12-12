// Shared content types

export interface Translation {
  vi: string;
  en: string;
  [key: string]: string;
}

export interface FilterState {
  search: string;
  startDate: string; // ISO yyyy-mm-dd
  endDate: string;   // ISO yyyy-mm-dd
  author: string;
}

export interface DeleteConfirmState {
  show: boolean;
  id: string | null;
}

export interface ReflectionFormData {
  id: string | null;
  title: Translation;
  content: Translation;
  date: string;     // ISO yyyy-mm-dd
  author: string;
  thumbnail?: string; // URL to reflection thumbnail image — cropped to the card aspect ratio
  thumbnailFull?: string; // URL to the original, uncropped photo — used on the detail-page hero
  facebookLink?: string;
  youtubeLink?: string;
  driveLink?: string;
  status?: 'draft' | 'published' | 'deleted';
  // What it was before it was archived, so Restore puts a draft back as a draft.
  archivedFrom?: 'draft' | 'published';
  deletedAt?: string;
}

export interface Reflection extends Omit<ReflectionFormData, 'id'> {
  id: string;
  createdAt: string; // ISO datetime
  updatedAt: string; // ISO datetime
  status: 'draft' | 'published' | 'deleted';
  deletedAt?: string;
}

export interface Event {
  id: string;
  name: Translation;
  date: string; // ISO yyyy-mm-dd
  time: string; // e.g., '5:00 PM'
  location: string;
  content?: Translation; // Changed from description to content
  thumbnail?: string; // URL to event thumbnail image — cropped to the card aspect ratio
  thumbnailPath?: string; // Firebase Storage path
  thumbnailFull?: string; // URL to the original, uncropped photo — used on the detail-page hero
  facebookLink?: string;
  youtubeLink?: string;
  driveLink?: string;
  status: 'draft' | 'published' | 'deleted';
  archivedFrom?: 'draft' | 'published';
  deletedAt?: string;
}

export interface BilingualDocument {
  id: string;
  title: Translation;
  content: Translation;
  date: string;
  author: string;
  facebookLink?: string;
  youtubeLink?: string;
  driveLink?: string;
  status?: 'draft' | 'published' | 'deleted';
  deletedAt?: string;
  metadata: {
    lastModified: string;
    wordCount: {
      en: number;
      vi: number;
    };
    status: 'draft' | 'published';
    publishedAt?: string;
    createdAt: string;
    updatedAt: string;
  };
}
