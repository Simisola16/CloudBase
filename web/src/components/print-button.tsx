'use client';

import React from 'react';
import { Printer } from 'lucide-react';

export function PrintTermsButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-[#3978F6] hover:text-[#3978F6] dark:border-[#24344B] dark:bg-[#101D30] dark:text-[#A8B3C5] dark:hover:border-[#55A6FF] dark:hover:text-[#55A6FF] print:hidden"
    >
      <Printer className="h-3.5 w-3.5" />
      <span>Print or Save PDF</span>
    </button>
  );
}
