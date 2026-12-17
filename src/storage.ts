import { sanitize, type Settings } from './state';

// All storage is best-effort: private browsing or full quotas must not break the app.

const SETTINGS_KEY = 'currently-reading-frame:settings';
const DB_NAME = 'currently-reading-frame';
const STORE = 'images';

export type ImageKey = 'photo' | 'cover';

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    return sanitize(raw ? JSON.parse(raw) : null);
  } catch {
    return sanitize(null);
  }
}

export function saveSettings(settings: Settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore
  }
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch((err) => {
    dbPromise = null;
    throw err;
  });
  return dbPromise;
}

async function run<T>(mode: IDBTransactionMode, op: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = op(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export async function loadImage(key: ImageKey): Promise<Blob | null> {
  try {
    const value = await run('readonly', (store) => store.get(key));
    return value instanceof Blob ? value : null;
  } catch {
    return null;
  }
}

export async function saveImage(key: ImageKey, blob: Blob | null) {
  try {
    if (blob) await run('readwrite', (store) => store.put(blob, key));
    else await run('readwrite', (store) => store.delete(key));
  } catch {
    // Ignore
  }
}
