import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@cloudbase/ui', '@cloudbase/shared'],
  ...(process.env.VERCEL ? {} : { output: 'standalone' }),
  poweredByHeader: false,
};

export default nextConfig;
