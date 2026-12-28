import type { Metadata } from 'next';
import './globals.css';
import { AppProviders } from '../components/providers';

export const metadata: Metadata = {
  metadataBase: new URL('https://databaseorbit.com'),
  title: {
    default: 'Database Orbit — Linux & Windows Cloud VPS Hosting',
    template: '%s | Database Orbit',
  },
  description:
    'Deploy dedicated Linux and licensed Windows Server Cloud VPS instances with custom login credentials, dedicated IPv4, global data centers, and flat monthly USD billing.',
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
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{window.__orbitInstallPrompt=null;window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__orbitInstallPrompt=e;window.dispatchEvent(new Event('orbit:install-prompt-ready'));});window.addEventListener('appinstalled',function(){window.__orbitInstallPrompt=null;window.dispatchEvent(new Event('orbit:app-installed'));});if('serviceWorker' in navigator&&location.pathname.indexOf('/admin')===0){navigator.serviceWorker.register('/sw-admin-support.js',{scope:'/'}).catch(function(){});}}catch(_){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
