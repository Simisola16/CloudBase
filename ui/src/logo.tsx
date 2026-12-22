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
 * Custom geometric Database Orbit mark combining a layered database cylinder
 * encircled by an orbital control-plane ring and satellite node.
 */
export function CloudbaseLogo({ variant = 'full', size = 'md', className }: CloudbaseLogoProps) {
  const dim = SIZES[size];
  return (
    <span className={cn('inline-flex items-center gap-2.5 select-none', className)} aria-label="Database Orbit">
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
        {/* Tilted orbital ring around the database core */}
        <ellipse
          cx="18"
          cy="18.5"
          rx="12.5"
          ry="5.2"
          transform="rotate(-22 18 18.5)"
          stroke="#55A6FF"
          strokeWidth="1.5"
          strokeOpacity="0.9"
        />
        {/* Layered database core */}
        <ellipse cx="18" cy="13.5" rx="5.2" ry="2" fill="#3978F6" fillOpacity="0.32" stroke="#3978F6" strokeWidth="1.45" />
        <path
          d="M12.8 13.5V18.2C12.8 19.3 15.13 20.2 18 20.2C20.87 20.2 23.2 19.3 23.2 18.2V13.5"
          stroke="#3978F6"
          strokeWidth="1.45"
          strokeLinecap="round"
        />
        <path
          d="M12.8 18.2V22.8C12.8 23.9 15.13 24.8 18 24.8C20.87 24.8 23.2 23.9 23.2 22.8V18.2"
          stroke="#55A6FF"
          strokeWidth="1.45"
          strokeLinecap="round"
        />
        {/* Orbiting node */}
        <circle cx="28.6" cy="13.4" r="1.8" fill="#FFFFFF" />
      </svg>
      {variant === 'full' && (
        <span className={cn('font-semibold tracking-tight text-slate-900 dark:text-white', dim.text)}>
          Database <span className="text-[#3978F6]">Orbit</span>
        </span>
      )}
    </span>
  );
}

export const DatabaseOrbitLogo = CloudbaseLogo;
