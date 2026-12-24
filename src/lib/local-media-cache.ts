const DB_NAME = "studyweb_media_cache_v1";
const STORE_NAME = "files";

type CachedMediaEntry = {
  noteId: string;
  mimeType: string;
  blob: Blob;
  updatedAt: number;
};

function openMediaDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || typeof window.indexedDB === "undefined") {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "noteId" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveLocalMediaBlob(
  noteId: string,
  file: Blob,
  mimeType?: string
): Promise<void> {
  if (!noteId || !file || file.size === 0) return;
  const db = await openMediaDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const entry: CachedMediaEntry = {
        noteId,
        mimeType: mimeType || file.type || "application/octet-stream",
        blob: file,
        updatedAt: Date.now(),
      };
      store.put(entry);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function getLocalMediaObjectUrl(noteId: string): Promise<string | null> {
  if (!noteId) return null;
  const db = await openMediaDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(noteId);
      req.onsuccess = () => {
        const result = req.result as CachedMediaEntry | undefined;
        db.close();
        if (result?.blob instanceof Blob && result.blob.size > 0) {
          try {
            resolve(URL.createObjectURL(result.blob));
            return;
          } catch {
            resolve(null);
            return;
          }
        }
        resolve(null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function deleteLocalMediaBlob(noteId: string): Promise<void> {
  if (!noteId) return;
  const db = await openMediaDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(noteId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
