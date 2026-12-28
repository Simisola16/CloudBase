import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@cloudbase/ui', '@cloudbase/shared'],
  ...(process.env.VERCEL ? {} : { output: 'standalone' }),
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/sw-admin-support.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
        ],
      },
      {
        source: '/admin-support-manifest.webmanifest',
        headers: [
          { key: 'Content-Type', value: 'application/manifest+json; charset=utf-8' },
          { key: 'Cache-Control', value: 'no-cache, must-revalidate' },
        ],
      },
    ];
  },
};

export default nextConfig;
