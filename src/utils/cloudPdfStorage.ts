import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  OperationType,
  db,
  handleFirestoreError,
  storage,
} from '../lib/firebase';
import type { AcademicNote } from '../types/note';
import { sanitizePdfFileName } from './pdfHelper';
import { blobToBase64, getPdfBlob, savePdfBlob } from './storageDb';

const BINARY_CHUNK_BYTES = 360 * 1024; // ~480 KB base64 per Firestore chunk (< 700 KB rule cap)
let storageBucketAvailable: boolean | null = null;

export interface CloudPdfUploadResult {
  storageMode: 'storage' | 'firestore';
  storagePath?: string;
  fileUrl?: string;
  chunkCount?: number;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const sliceSize = 0x8000;
  for (let i = 0; i < bytes.length; i += sliceSize) {
    const slice = bytes.subarray(i, i + sliceSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Attempts Firebase Storage upload first (if enabled in Firebase Console),
 * falling back seamlessly to chunked Firestore documents so PDFs persist online across devices.
 */
export async function uploadPdfToCloud(
  noteId: string,
  authorId: string,
  file: File,
): Promise<CloudPdfUploadResult> {
  const cleanName = sanitizePdfFileName(file.name);
  const storagePath = `notes/${authorId}/${noteId}/${cleanName}`;

  if (storageBucketAvailable !== false) {
    try {
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, file, {
        contentType: 'application/pdf',
      });
      const downloadUrl = await getDownloadURL(storageRef);
      storageBucketAvailable = true;
      await savePdfBlob(noteId, file);
      return {
        storageMode: 'storage',
        storagePath,
        fileUrl: downloadUrl,
      };
    } catch {
      storageBucketAvailable = false;
    }
  }

  // Fallback: persist PDF bytes online in Firestore /noteFiles/{noteId}/chunks/{i}
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const totalChunks = Math.max(1, Math.ceil(bytes.byteLength / BINARY_CHUNK_BYTES));
  const sizeKb = Math.max(1, Math.round(bytes.byteLength / 1024));

  const metaPath = `noteFiles/${noteId}`;
  try {
    const metaBatch = writeBatch(db);
    metaBatch.set(doc(db, 'noteFiles', noteId), {
      noteId,
      authorId,
      fileName: cleanName,
      fileSizeKb: sizeKb,
      chunkCount: totalChunks,
      mimeType: 'application/pdf',
      createdAt: serverTimestamp(),
    });
    await metaBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, metaPath);
  }

  const chunkBatchLimit = 10;
  for (let start = 0; start < totalChunks; start += chunkBatchLimit) {
    const batch = writeBatch(db);
    const end = Math.min(totalChunks, start + chunkBatchLimit);
    for (let idx = start; idx < end; idx++) {
      const chunkBytes = bytes.subarray(
        idx * BINARY_CHUNK_BYTES,
        (idx + 1) * BINARY_CHUNK_BYTES,
      );
      const base64Chunk = uint8ArrayToBase64(chunkBytes);
      batch.set(doc(db, 'noteFiles', noteId, 'chunks', String(idx)), {
        authorId,
        index: idx,
        data: base64Chunk,
      });
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(
        error,
        OperationType.CREATE,
        `noteFiles/${noteId}/chunks`,
      );
    }
  }

  await savePdfBlob(noteId, file);
  return {
    storageMode: 'firestore',
    chunkCount: totalChunks,
  };
}

export async function fetchPdfBlobFromCloud(note: AcademicNote): Promise<Blob> {
  // Check local browser cache first for fast repeated downloads/summaries
  const cached = await getPdfBlob(note.id);
  if (cached) {
    return cached;
  }

  if (note.storageMode === 'storage' && note.fileUrl) {
    const response = await fetch(note.fileUrl);
    if (!response.ok) {
      throw new Error('Could not download the PDF from Firebase Storage.');
    }
    const rawBlob = await response.blob();
    const pdfBlob = new Blob([rawBlob], { type: 'application/pdf' });
    await savePdfBlob(note.id, pdfBlob);
    return pdfBlob;
  }

  const metaRef = doc(db, 'noteFiles', note.id);
  let metaSnap;
  try {
    metaSnap = await getDoc(metaRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `noteFiles/${note.id}`);
  }

  if (!metaSnap.exists()) {
    throw new Error('Stored PDF file record was not found.');
  }

  const chunksQuery = query(
    collection(db, 'noteFiles', note.id, 'chunks'),
    orderBy('index', 'asc'),
  );
  let chunksSnap;
  try {
    chunksSnap = await getDocs(chunksQuery);
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      `noteFiles/${note.id}/chunks`,
    );
  }

  if (chunksSnap.empty) {
    throw new Error('Stored PDF binary chunks were not found.');
  }

  const byteParts: BlobPart[] = [];
  chunksSnap.forEach((chunkDoc) => {
    const chunkData = chunkDoc.data() as { data?: string };
    if (typeof chunkData.data === 'string' && chunkData.data.length > 0) {
      const decoded = base64ToUint8Array(chunkData.data);
      const copy = new Uint8Array(decoded.byteLength);
      copy.set(decoded);
      byteParts.push(copy.buffer);
    }
  });

  const pdfBlob = new Blob(byteParts, { type: 'application/pdf' });
  await savePdfBlob(note.id, pdfBlob);
  return pdfBlob;
}

export async function fetchPdfBase64ForSummary(
  note: AcademicNote,
): Promise<string> {
  const blob = await fetchPdfBlobFromCloud(note);
  return blobToBase64(blob);
}
