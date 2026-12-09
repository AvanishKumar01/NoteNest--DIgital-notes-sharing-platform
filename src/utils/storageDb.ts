const DB_NAME = 'gla-digital-notes-files';
const DB_VERSION = 1;
const STORE_NAME = 'pdfs';

// Session fallback if Chrome blocks IndexedDB in restricted/incognito iframe contexts
const inMemoryPdfStore = new Map<string, Blob>();

export interface SaveBlobResult {
  savedToDisk: boolean;
  blockedByBrowser: boolean;
  errorMessage?: string;
}

function openPdfDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new DOMException('IndexedDB is unavailable.', 'SecurityError'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function savePdfBlob(
  noteId: string,
  blob: Blob,
): Promise<SaveBlobResult> {
  const typedBlob =
    blob.type === 'application/pdf'
      ? blob
      : new Blob([blob], { type: 'application/pdf' });
  inMemoryPdfStore.set(noteId, typedBlob);

  try {
    const db = await openPdfDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(typedBlob, noteId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return { savedToDisk: true, blockedByBrowser: false };
  } catch (err) {
    const isSecurityBlock =
      err instanceof DOMException &&
      (err.name === 'SecurityError' || err.name === 'NotAllowedError');
    const isQuotaExceeded =
      err instanceof DOMException && err.name === 'QuotaExceededError';

    return {
      savedToDisk: false,
      blockedByBrowser: isSecurityBlock,
      errorMessage: isSecurityBlock
        ? 'Chrome blocked persistent storage in this browsing context. Your PDF is kept in session memory.'
        : isQuotaExceeded
          ? 'Browser storage quota exceeded. Your PDF is kept in session memory only.'
          : 'Could not persist PDF to browser storage; kept in session memory.',
    };
  }
}

export async function getPdfBlob(noteId: string): Promise<Blob | null> {
  const cached = inMemoryPdfStore.get(noteId);
  if (cached) {
    return cached;
  }

  try {
    const db = await openPdfDb();
    const result = await new Promise<Blob | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(noteId);
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    if (result) {
      inMemoryPdfStore.set(noteId, result);
    }
    return result;
  } catch {
    return null;
  }
}

export async function clearAllPdfBlobs(): Promise<void> {
  inMemoryPdfStore.clear();
  try {
    const db = await openPdfDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore cleanup errors when storage is restricted
  }
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStoredJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota or SecurityError in restricted frames
  }
}
