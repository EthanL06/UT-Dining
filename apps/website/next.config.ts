import type { NextConfig } from 'next';

const staticExport = process.env.WEBSITE_STATIC_EXPORT === '1';
const cloudflare = process.env.WEBSITE_HOST === 'cloudflare';
const basePath = process.env.WEBSITE_BASE_PATH ?? '';

const nextConfig: NextConfig = {
  ...(staticExport ? { output: 'export' as const } : {}),
  ...(staticExport || cloudflare ? { images: { unoptimized: true } } : {}),
  basePath,
  trailingSlash: true,
  pageExtensions: staticExport ? ['tsx', 'ts'] : ['tsx', 'ts', 'dynamic.tsx'],
  poweredByHeader: false,
  turbopack: { rules: { '*.md': { type: 'text' } } },
  transpilePackages: ['@ut-dining/core'],
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};

export default nextConfig;
