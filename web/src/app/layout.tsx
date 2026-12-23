import type { Metadata } from 'next';
import './globals.css';
import { AppProviders } from '../components/providers';

export const metadata: Metadata = {
  metadataBase: new URL('https://databaseorbit.com'),
  title: {
    default: 'Database Orbit — Unified Multi-Provider Cloud Database Infrastructure',
    template: '%s | Database Orbit',
  },
  description:
    'Power your applications with secure, scalable and fully managed database infrastructure across MongoDB Atlas, Supabase, Amazon RDS and Cloudflare R2.',
  openGraph: {
    siteName: 'Database Orbit',
    url: 'https://databaseorbit.com',
    type: 'website',
  },
  icons: { icon: '/favicon.svg' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
        />
      </head>
      <body className="min-h-screen antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
