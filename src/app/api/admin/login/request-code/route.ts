import { NextRequest } from 'next/server';
import { forwardAdminLogin } from '@/lib/admin-login-proxy';

/** Step 1 of admin sign-in: Django emails a 6-digit code to an active admin. */
export async function POST(request: NextRequest) {
  return forwardAdminLogin(request, '/api/admin/login/request-code');
}
