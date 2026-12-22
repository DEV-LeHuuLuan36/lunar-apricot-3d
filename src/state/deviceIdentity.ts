import { randomBase64Url } from './ids';

const key = 'la3d_device_id';
const dbName = 'la3d-identity';
const storeName = 'identity';
const deviceIdPattern = /^[A-Za-z0-9_-]{24}$/;

function isDeviceId(value: unknown): value is string {
  return typeof value === 'string' && deviceIdPattern.test(value);
}

function readCookie(): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${key}=([^;]*)`));
  const raw = match?.[1];
  const value = raw ? decodeURIComponent(raw) : null;
  return isDeviceId(value) ? value : null;
}

function readIndexedDb(): Promise<string | null> {
  if (!('indexedDB' in window)) return Promise.resolve(null);
  return new Promise(resolve => {
    const request = indexedDB.open(dbName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onerror = () => resolve(null);
    request.onsuccess = () => {
      const db = request.result;
      const read = db.transaction(storeName, 'readonly').objectStore(storeName).get(key);
      read.onsuccess = () => {
        db.close();
        resolve(isDeviceId(read.result) ? read.result : null);
      };
      read.onerror = () => {
        db.close();
        resolve(null);
      };
    };
  });
}

function writeIndexedDb(id: string): void {
  if (!('indexedDB' in window)) return;
  const request = indexedDB.open(dbName, 1);
  request.onupgradeneeded = () => request.result.createObjectStore(storeName);
  request.onsuccess = () => {
    const db = request.result;
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(id, key);
    tx.oncomplete = () => db.close();
  };
}

export async function getDeviceId(): Promise<string> {
  const stored = localStorage.getItem(key);
  const existing = (isDeviceId(stored) ? stored : null) ?? readCookie() ?? (await readIndexedDb());
  const id = existing ?? randomBase64Url(18);
  localStorage.setItem(key, id);
  document.cookie = `${key}=${encodeURIComponent(id)}; Path=/; SameSite=Lax; Max-Age=31536000`;
  writeIndexedDb(id);
  return id;
}
