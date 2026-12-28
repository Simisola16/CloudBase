import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: 'Orbit Support Desk',
  description: 'Fast mobile-first support desk & live client chat for Database Orbit administrators.',
  manifest: '/admin-support-manifest.webmanifest',
  applicationName: 'Orbit Support',
  appleWebApp: {
    capable: true,
    title: 'Orbit Support',
    statusBarStyle: 'black-translucent',
  },
  icons: {
    icon: [
      { url: '/pwa/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/pwa/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/pwa/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: '#08111F',
};

export default function AdminSupportLayout({ children }: { children: React.ReactNode }) {
  return children;
}
