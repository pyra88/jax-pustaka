import { authenticateRequest } from '../../server/lib/auth.ts';
import { applyCors, requireMethod, sendJson, type ApiRequest, type ApiResponse } from '../../server/lib/http.ts';

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (applyCors(req, res)) return;
  if (!requireMethod(req, res, ['GET'])) return;

  const authContext = await authenticateRequest(req, res);
  if (!authContext) return;

  const { authUser, role, status } = authContext;
  sendJson(res, 200, {
    uid: authUser.uid,
    email: authUser.email || null,
    emailVerified: Boolean(authUser.email_verified),
    role,
    status,
  });
}
