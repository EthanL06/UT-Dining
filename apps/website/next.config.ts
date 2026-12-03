import type { NextConfig } from 'next';

const staticExport = process.env.WEBSITE_STATIC_EXPORT === '1';
const basePath = process.env.WEBSITE_BASE_PATH ?? '';

const nextConfig: NextConfig = {
  ...(staticExport ? { output: 'export' as const, images: { unoptimized: true } } : {}),
  basePath,
  trailingSlash: true,
  pageExtensions: staticExport ? ['tsx', 'ts'] : ['tsx', 'ts', 'dynamic.tsx'],
  poweredByHeader: false,
  transpilePackages: ['@ut-dining/core'],
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};

export default nextConfig;
