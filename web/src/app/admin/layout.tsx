import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'Private Operations Console — Database Orbit',
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function PrivateAdminLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
