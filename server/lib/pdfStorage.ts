import { getAdminBucket } from './firebaseAdmin.ts';
import { findSeedPdfSpec, generateSeedPdfBuffer } from './seedPdfs.ts';

const STORAGE_PREFIX = 'pdfs/';

export function isSafePdfFileId(fileId: string): boolean {
  if (!fileId || fileId.length > 160) return false;
  if (fileId.includes('..') || fileId.includes('/') || fileId.includes('\\')) return false;
  return /^[a-zA-Z0-9_.\-]+\.pdf$/.test(fileId);
}

function getObjectPath(fileId: string): string {
  return `${STORAGE_PREFIX}${fileId}`;
}

export async function uploadPdfToStorage(params: {
  fileId: string;
  buffer: Buffer;
  originalName: string;
  uploadedBy: string;
}): Promise<void> {
  if (!isSafePdfFileId(params.fileId)) {
    throw new Error('Identifier berkas PDF tidak valid.');
  }

  const bucket = getAdminBucket();
  if (!bucket) {
    throw new Error(
      'Firebase Storage belum terkonfigurasi di server. Atur FIREBASE_STORAGE_BUCKET dan kredensial Firebase Admin SDK (FIREBASE_CLIENT_EMAIL & FIREBASE_PRIVATE_KEY atau FIREBASE_SERVICE_ACCOUNT_KEY).'
    );
  }

  const objectRef = bucket.file(getObjectPath(params.fileId));
  await objectRef.save(params.buffer, {
    resumable: false,
    contentType: 'application/pdf',
    metadata: {
      cacheControl: 'private, max-age=300',
      contentDisposition: `inline; filename="${params.fileId}"`,
      metadata: {
        originalName: params.originalName,
        uploadedBy: params.uploadedBy,
      },
    },
  });
}

export async function getPdfBufferFromStorage(fileId: string): Promise<Buffer | null> {
  if (!isSafePdfFileId(fileId)) {
    throw new Error('Identifier berkas PDF tidak valid.');
  }

  const bucket = getAdminBucket();
  if (bucket) {
    const objectRef = bucket.file(getObjectPath(fileId));
    const [exists] = await objectRef.exists();
    if (exists) {
      const [bytes] = await objectRef.download();
      return bytes;
    }
  }

  // Generate curated seed PDFs in-memory (no local fs) and cache in Firebase Storage if configured
  const seedSpec = findSeedPdfSpec(fileId);
  if (seedSpec) {
    const generated = await generateSeedPdfBuffer(seedSpec);
    if (bucket) {
      bucket
        .file(getObjectPath(fileId))
        .save(generated, {
          resumable: false,
          contentType: 'application/pdf',
          metadata: {
            cacheControl: 'private, max-age=300',
            contentDisposition: `inline; filename="${fileId}"`,
            metadata: {
              originalName: fileId,
              uploadedBy: 'system-seed',
            },
          },
        })
        .catch((err) => {
          console.warn(
            'Best-effort seed PDF upload to Firebase Storage skipped:',
            err instanceof Error ? err.message : err
          );
        });
    }
    return generated;
  }

  return null;
}

export async function deletePdfFromStorage(fileId: string): Promise<boolean> {
  if (!isSafePdfFileId(fileId)) {
    throw new Error('Identifier berkas PDF tidak valid.');
  }

  const bucket = getAdminBucket();
  if (!bucket) {
    throw new Error(
      'Firebase Storage belum terkonfigurasi di server. Atur FIREBASE_STORAGE_BUCKET dan kredensial Firebase Admin SDK.'
    );
  }

  const objectRef = bucket.file(getObjectPath(fileId));
  await objectRef.delete({ ignoreNotFound: true });
  return true;
}
