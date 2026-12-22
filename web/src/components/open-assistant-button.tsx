'use client';

import React from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '@cloudbase/ui';
import { useCommandPalette } from './providers';

export function OpenAssistantButton({
  variant = 'outline',
  size = 'lg',
  label = 'Ask Database Orbit AI',
}: {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}) {
  const { openAssistant } = useCommandPalette();
  return (
    <Button variant={variant} size={size} type="button" onClick={openAssistant}>
      <Sparkles className="h-4 w-4 text-[#3978F6] dark:text-[#55A6FF]" />
      {label}
    </Button>
  );
}
