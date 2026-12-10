import React from 'react';
import { notFound } from 'next/navigation';
import { DocsLayoutView } from '../../../components/docs-layout';
import { DOC_PAGES, findDocPage } from '../../../lib/docs-content';

export function generateStaticParams() {
  return DOC_PAGES.map((p) => ({ slug: p.slug }));
}

export default async function DocDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const page = findDocPage(slug);
  if (!page) notFound();
  return <DocsLayoutView page={page} />;
}
