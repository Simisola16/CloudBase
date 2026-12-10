'use client';

import React from 'react';
import { cn } from './cn';

export interface CloudbaseLogoProps {
  variant?: 'full' | 'mark';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZES = {
  sm: { icon: 24, text: 'text-sm' },
  md: { icon: 28, text: 'text-base' },
  lg: { icon: 36, text: 'text-xl' },
};

/**
 * Custom geometric Cloudbase mark combining a faceted cloud enclosure with
 * layered database storage planes and a control-plane node nexus.
 */
export function CloudbaseLogo({ variant = 'full', size = 'md', className }: CloudbaseLogoProps) {
  const dim = SIZES[size];
  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width={dim.icon}
        height={dim.icon}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1.5"
          y="1.5"
          width="33"
          height="33"
          rx="8"
          className="fill-[#08111F] dark:fill-[#101D30] stroke-[#24344B]"
          strokeWidth="1.5"
        />
        {/* Upper geometric cloud frame */}
        <path
          d="M11 16.5C11 12.91 13.91 10 17.5 10C20.51 10 23.04 12.05 23.78 14.84C25.63 15.17 27 16.78 27 18.7C27 20.86 25.25 22.6 23.1 22.6H12.4C10.52 22.6 9 21.08 9 19.2C9 17.64 10.05 16.32 11.48 15.92"
          stroke="#55A6FF"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Layered database storage planes */}
        <ellipse cx="18" cy="18.2" rx="5.5" ry="1.8" fill="#3978F6" fillOpacity="0.28" stroke="#3978F6" strokeWidth="1.4" />
        <path
          d="M12.5 18.2V22.2C12.5 23.19 14.96 24 18 24C21.04 24 23.5 23.19 23.5 22.2V18.2"
          stroke="#3978F6"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d="M12.5 22.2V25.7C12.5 26.69 14.96 27.5 18 27.5C21.04 27.5 23.5 26.69 23.5 25.7V22.2"
          stroke="#55A6FF"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        {/* Control plane node indicator */}
        <circle cx="18" cy="13.2" r="1.4" fill="#FFFFFF" />
      </svg>
      {variant === 'full' && (
        <span className={cn('font-semibold tracking-tight text-slate-900 dark:text-white', dim.text)}>
          Cloud<span className="text-[#3978F6]">base</span>
        </span>
      )}
    </span>
  );
}
