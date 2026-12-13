import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import {
  cert,
  getApp,
  getApps,
  initializeApp,
  type App as FirebaseAdminApp,
} from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..', '..');

export const DEFAULT_ADMIN_EMAIL = 'zhafirasamsir@gmail.com';
export const IS_VERCEL = process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
}

function loadFirebaseAppletConfig(): FirebaseAppletConfig | null {
  const candidates = [
    path.resolve(PROJECT_ROOT, 'firebase-applet-config.json'),
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
  ];
  for (const configPath of candidates) {
    try {
      if (!fs.existsSync(configPath)) continue;
      const raw = fs.readFileSync(configPath, 'utf-8');
      const parsed = JSON.parse(raw) as FirebaseAppletConfig;
      if (
        !parsed.projectId ||
        parsed.projectId === 'remixed-project-id' ||
        parsed.firestoreDatabaseId === 'remixed-firestore-database-id'
      ) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }
  return null;
}

const appletConfig = loadFirebaseAppletConfig();

export const resolvedProjectId: string | undefined =
  process.env.FIREBASE_PROJECT_ID?.trim() ||
  process.env.VITE_FIREBASE_PROJECT_ID?.trim() ||
  appletConfig?.projectId ||
  undefined;

export const resolvedDatabaseId: string | undefined =
  process.env.FIREBASE_DATABASE_ID?.trim() ||
  process.env.VITE_FIREBASE_DATABASE_ID?.trim() ||
  appletConfig?.firestoreDatabaseId ||
  undefined;

export const resolvedStorageBucket: string | undefined =
  process.env.FIREBASE_STORAGE_BUCKET?.trim() ||
  process.env.VITE_FIREBASE_STORAGE_BUCKET?.trim() ||
  appletConfig?.storageBucket ||
  undefined;

let adminApp: FirebaseAdminApp | null = null;
let adminDb: Firestore | null = null;
let hasServiceAccountCredentials = false;
let initialized = false;

function normalizePrivateKey(key: string): string {
  return key.replace(/\\n/g, '\n');
}

function ensureInitialized(): void {
  if (initialized) return;
  initialized = true;

  const existingApps = getApps();
  if (existingApps.length > 0) {
    adminApp = getApp();
    if (
      Boolean(process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim()) ||
      (Boolean(process.env.FIREBASE_CLIENT_EMAIL?.trim()) &&
        Boolean(process.env.FIREBASE_PRIVATE_KEY?.trim()))
    ) {
      hasServiceAccountCredentials = true;
      adminDb =
        resolvedDatabaseId && resolvedDatabaseId !== '(default)'
          ? getFirestore(adminApp, resolvedDatabaseId)
          : getFirestore(adminApp);
    }
    return;
  }

  // Option B: Full service account JSON string
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim();
  if (serviceAccountJson) {
    try {
      const parsed = JSON.parse(serviceAccountJson) as {
        project_id?: string;
        client_email?: string;
        private_key?: string;
      };
      if (parsed.project_id && parsed.client_email && parsed.private_key) {
        adminApp = initializeApp({
          credential: cert({
            projectId: parsed.project_id,
            clientEmail: parsed.client_email,
            privateKey: normalizePrivateKey(parsed.private_key),
          }),
          projectId: parsed.project_id,
          storageBucket: resolvedStorageBucket,
        });
        hasServiceAccountCredentials = true;
        adminDb =
          resolvedDatabaseId && resolvedDatabaseId !== '(default)'
            ? getFirestore(adminApp, resolvedDatabaseId)
            : getFirestore(adminApp);
        return;
      }
    } catch (err) {
      console.error(
        'Invalid FIREBASE_SERVICE_ACCOUNT_KEY JSON:',
        err instanceof Error ? err.message : err
      );
    }
  }

  // Option A: Individual service account fields (recommended for Vercel)
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim();
  if (resolvedProjectId && clientEmail && privateKey) {
    adminApp = initializeApp({
      credential: cert({
        projectId: resolvedProjectId,
        clientEmail,
        privateKey: normalizePrivateKey(privateKey),
      }),
      projectId: resolvedProjectId,
      storageBucket: resolvedStorageBucket,
    });
    hasServiceAccountCredentials = true;
    adminDb =
      resolvedDatabaseId && resolvedDatabaseId !== '(default)'
        ? getFirestore(adminApp, resolvedDatabaseId)
        : getFirestore(adminApp);
    return;
  }

  // Fallback: Project-ID-only initialization (verifyIdToken requires no IAM)
  if (resolvedProjectId) {
    adminApp = initializeApp({
      projectId: resolvedProjectId,
      storageBucket: resolvedStorageBucket,
    });
  }
}

export function getAdminState(): {
  adminApp: FirebaseAdminApp | null;
  adminDb: Firestore | null;
  hasServiceAccountCredentials: boolean;
  storageBucket: string | undefined;
  storageConfigured: boolean;
} {
  ensureInitialized();
  return {
    adminApp,
    adminDb,
    hasServiceAccountCredentials,
    storageBucket: resolvedStorageBucket,
    storageConfigured: Boolean(adminApp && hasServiceAccountCredentials && resolvedStorageBucket),
  };
}

export function getAdminBucket() {
  const state = getAdminState();
  if (!state.adminApp || !state.hasServiceAccountCredentials || !state.storageBucket) {
    return null;
  }
  return getStorage(state.adminApp).bucket(state.storageBucket);
}

export function getAllowedAdminEmails(): Set<string> {
  const configured = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
  return new Set([DEFAULT_ADMIN_EMAIL.toLowerCase(), ...configured]);
}
