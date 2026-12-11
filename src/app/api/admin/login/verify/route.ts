import { NextRequest } from 'next/server';
import { forwardAdminLogin } from '@/lib/admin-login-proxy';

/** Step 2 of admin sign-in: a correct code sets the 24-hour admin_session cookie. */
export async function POST(request: NextRequest) {
  return forwardAdminLogin(request, '/api/admin/login/verify');
}
