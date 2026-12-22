import { NextRequest, NextResponse } from 'next/server';
import { backendFetch } from '@/lib/backend-client';

// Media Engine test upload, in two steps so the file never passes through
// Vercel (it refuses request bodies over 4.5 MB):
//   { step: 'presign', contentType, size }  -> { uploadUrl, key }
//   (the browser PUTs the file to uploadUrl, straight to R2)
//   { step: 'process', key, mediaType, thumbnails } -> the new media asset
// Both go to production or dev, as the Production / Dev switch says.
export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  try {
    if (body.step === 'presign') {
      const res = await backendFetch('/api/upload/presign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contentType: body.contentType, size: body.size, prefix: 'uploads' }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return NextResponse.json({ error: data.error || `Could not get an upload URL (${res.status})` }, { status: res.status });
      }
      return NextResponse.json({ uploadUrl: data.uploadUrl, key: data.key });
    }

    if (body.step === 'process') {
      const res = await backendFetch('/api/media/remote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          remote_key: body.key,
          media_type: body.mediaType === 'VIDEO' ? 'VIDEO' : 'IMAGE',
          thumbnails: Array.isArray(body.thumbnails) ? body.thumbnails : [720],
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return NextResponse.json({ error: data.error || `Could not start processing (${res.status})` }, { status: res.status });
      }
      return NextResponse.json(data, { status: 201 });
    }

    return NextResponse.json({ error: 'step must be presign or process' }, { status: 400 });
  } catch (err: unknown) {
    console.error('Media Engine test upload failed:', err);
    return NextResponse.json({ error: 'Backend unreachable' }, { status: 503 });
  }
}
