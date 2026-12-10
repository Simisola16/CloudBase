import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@cloudbase/ui', '@cloudbase/shared'],
  output: 'standalone',
  poweredByHeader: false,
};

export default nextConfig;
