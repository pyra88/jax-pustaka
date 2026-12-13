import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { getAdminState, getAllowedAdminEmails } from './firebaseAdmin.ts';
import { sendJson, type ApiRequest, type ApiResponse } from './http.ts';

export interface AuthContext {
  authUser: DecodedIdToken;
  role: 'admin' | 'member';
  status: 'active' | 'suspended';
}

async function resolveUserRoleAndStatus(decoded: DecodedIdToken): Promise<{
  role: 'admin' | 'member';
  status: 'active' | 'suspended';
}> {
  const adminEmails = getAllowedAdminEmails();
  const tokenEmail = (decoded.email || '').toLowerCase();
  const isTokenAdmin =
    decoded.admin === true ||
    (decoded.email_verified === true && Boolean(tokenEmail) && adminEmails.has(tokenEmail));

  let role: 'admin' | 'member' = isTokenAdmin ? 'admin' : 'member';
  let status: 'active' | 'suspended' = 'active';

  const { adminDb } = getAdminState();
  if (adminDb) {
    try {
      const snap = await adminDb.collection('users').doc(decoded.uid).get();
      if (snap.exists) {
        const data = snap.data() as { role?: string; status?: string } | undefined;
        if (data?.status === 'suspended') {
          status = 'suspended';
        }
        if (data?.role === 'admin' && decoded.email_verified === true && status === 'active') {
          role = 'admin';
        }
      }
    } catch (err) {
      console.warn('Firestore Admin lookup failed:', err instanceof Error ? err.message : err);
    }
  }

  return { role, status };
}

export async function authenticateRequest(
  req: ApiRequest,
  res: ApiResponse
): Promise<AuthContext | null> {
  const { adminApp } = getAdminState();
  if (!adminApp) {
    sendJson(res, 503, { error: 'Konfigurasi autentikasi server belum siap.' });
    return null;
  }

  const headerRaw = req.headers.authorization;
  const authHeader = Array.isArray(headerRaw) ? headerRaw[0] : headerRaw;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    sendJson(res, 401, { error: 'Autentikasi diperlukan. Silakan masuk terlebih dahulu.' });
    return null;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    sendJson(res, 401, { error: 'Token autentikasi tidak valid.' });
    return null;
  }

  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    const { role, status } = await resolveUserRoleAndStatus(decoded);
    return {
      authUser: decoded,
      role,
      status,
    };
  } catch {
    sendJson(res, 401, { error: 'Sesi login tidak valid atau kedaluwarsa.' });
    return null;
  }
}

export function requireActiveAccount(res: ApiResponse, context: AuthContext): boolean {
  if (context.status === 'suspended') {
    sendJson(res, 403, {
      error: 'Akun Anda sedang ditangguhkan oleh administrator. Hubungi pengelola perpustakaan.',
    });
    return false;
  }
  return true;
}

export function requireVerifiedAdmin(res: ApiResponse, context: AuthContext): boolean {
  if (context.status === 'suspended' || context.role !== 'admin') {
    sendJson(res, 403, {
      error: 'Akses ditolak. Hanya administrator terverifikasi yang dapat mengakses endpoint ini.',
    });
    return false;
  }
  return true;
}
