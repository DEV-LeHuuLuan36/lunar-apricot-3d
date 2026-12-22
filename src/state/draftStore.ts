import type { Draft } from '../types/tree';
import { isRecord } from './validators';

const key = 'la3d-draft';
const dbName = 'la3d-drafts';

function isDraft(value: unknown): value is Draft {
  return isRecord(value) && typeof value.title === 'string' && typeof value.senderName === 'string' && typeof value.hideAmountsBeforeOpen === 'boolean' && Array.isArray(value.envelopes) && value.envelopes.length >= 1 && value.envelopes.length <= 30;
}

function mirrorToIndexedDb(draft: Draft): void {
  if (!('indexedDB' in window)) return;
  const request = indexedDB.open(dbName, 1);
  request.onupgradeneeded = () => request.result.createObjectStore('drafts');
  request.onsuccess = () => {
    const db = request.result;
    const tx = db.transaction('drafts', 'readwrite');
    tx.objectStore('drafts').put(draft, key);
    tx.oncomplete = () => db.close();
  };
}

export const draftStore = {
  save(draft: Draft): void {
    localStorage.setItem(key, JSON.stringify(draft));
    mirrorToIndexedDb(draft);
  },
  load(): Draft | null {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      return isDraft(parsed) ? parsed : null;
    } catch {
      return null;
    }
  },
};

