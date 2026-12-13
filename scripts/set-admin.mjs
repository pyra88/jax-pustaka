/**
 * Secure Admin Provisioning Script for Pustaka Aksara
 *
 * Usage:
 *   node scripts/set-admin.mjs <email> [admin|member]
 *
 * Required environment variables:
 *   FIREBASE_PROJECT_ID
 *   FIREBASE_CLIENT_EMAIL
 *   FIREBASE_PRIVATE_KEY
 *   FIREBASE_DATABASE_ID (optional, defaults to "(default)")
 *   (or FIREBASE_SERVICE_ACCOUNT_KEY JSON string)
 */
import dotenv from 'dotenv';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

dotenv.config();

const targetEmail = process.argv[2]?.trim();
const targetRole = process.argv[3]?.trim() || 'admin';

if (!targetEmail || !['admin', 'member'].includes(targetRole)) {
  console.error('Usage: node scripts/set-admin.mjs <user-email> [admin|member]');
  process.exit(1);
}

let app;
if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
  const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
  app = initializeApp({
    credential: cert({
      projectId: sa.project_id,
      clientEmail: sa.client_email,
      privateKey: sa.private_key.replace(/\\n/g, '\n'),
    }),
    projectId: sa.project_id,
  });
} else {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (!projectId || !clientEmail || !privateKey) {
    console.error(
      'Missing credentials. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY (or FIREBASE_SERVICE_ACCOUNT_KEY).'
    );
    process.exit(1);
  }

  app = initializeApp({
    credential: cert({
      projectId,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, '\n'),
    }),
    projectId,
  });
}

const dbId = process.env.FIREBASE_DATABASE_ID;
const db = dbId && dbId !== '(default)' ? getFirestore(app, dbId) : getFirestore(app);
const auth = getAuth(app);

async function run() {
  const user = await auth.getUserByEmail(targetEmail);
  await auth.setCustomUserClaims(user.uid, {
    admin: targetRole === 'admin',
    role: targetRole,
  });

  const userRef = db.collection('users').doc(user.uid);
  const existing = await userRef.get();
  const payload = {
    uid: user.uid,
    email: user.email || targetEmail,
    displayName: existing.exists
      ? existing.data()?.displayName || user.displayName || targetEmail.split('@')[0]
      : user.displayName || targetEmail.split('@')[0],
    role: targetRole,
    status: existing.exists ? existing.data()?.status || 'active' : 'active',
    updatedAt: FieldValue.serverTimestamp(),
  };
  if (!existing.exists) {
    payload.createdAt = FieldValue.serverTimestamp();
  }
  await userRef.set(payload, { merge: true });

  console.log(`Updated ${targetEmail} (uid: ${user.uid}) to role="${targetRole}".`);
  console.log('Ask the user to sign out and sign back in so their ID token refreshes.');
}

run().catch((err) => {
  console.error('Failed to update role:', err.message);
  process.exit(1);
});
