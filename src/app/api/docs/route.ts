import { NextRequest, NextResponse } from 'next/server';
import { docMeta, loadDocs } from '@/lib/docs';
import { docParts } from '@/lib/docs-search';

// GET /api/docs: every document without its text. ?slug= gives one with its text, ?parts=1 the texts to search in.
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const docs = loadDocs();

  const slug = searchParams.get('slug');
  if (slug) {
    const doc = docs.find((d) => d.slug === slug);
    return doc ? NextResponse.json(doc) : NextResponse.json({ message: 'Document not found' }, { status: 404 });
  }
  return NextResponse.json(searchParams.has('parts') ? docParts(docs) : docs.map(docMeta));
}
