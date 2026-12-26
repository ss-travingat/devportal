import { NextResponse } from 'next/server';
import { devFetch } from '@/lib/backend-client';

// The moderation test lives on the dev server only, so this ignores the Production / Dev switch.
export async function GET() {
  try {
    const res = await devFetch('/api/internal/devportal/moderation/test-results', { cache: 'no-store' });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ error: 'unreachable' }, { status: 502 });
  }
}
