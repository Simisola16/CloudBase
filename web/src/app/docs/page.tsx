import React from 'react';
import { DocsLayoutView } from '../../components/docs-layout';
import { DOC_PAGES } from '../../lib/docs-content';

export default function DocsIndexPage() {
  return <DocsLayoutView page={DOC_PAGES[0]} />;
}
