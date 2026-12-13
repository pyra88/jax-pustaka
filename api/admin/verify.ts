import { authenticateRequest, requireVerifiedAdmin } from '../../server/lib/auth.ts';
import { getAdminState } from '../../server/lib/firebaseAdmin.ts';
import { applyCors, requireMethod, sendJson, type ApiRequest, type ApiResponse } from '../../server/lib/http.ts';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (applyCors(req, res)) return;
  if (!requireMethod(req, res, ['GET'])) return;

  const authContext = await authenticateRequest(req, res);
  if (!authContext) return;
  if (!requireVerifiedAdmin(res, authContext)) return;

  const state = getAdminState();
  sendJson(res, 200, {
    authorized: true,
    uid: authContext.authUser.uid,
    email: authContext.authUser.email || null,
    role: 'admin',
    adminSdkConfigured: state.hasServiceAccountCredentials,
    storageConfigured: state.storageConfigured,
  });
}
