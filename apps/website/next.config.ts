import type { NextConfig } from 'next';

const staticExport = process.env.WEBSITE_STATIC_EXPORT === '1';
const basePath = process.env.WEBSITE_BASE_PATH ?? '';

const nextConfig: NextConfig = {
  ...(staticExport ? { output: 'export' as const, images: { unoptimized: true } } : {}),
  basePath,
  trailingSlash: true,
  pageExtensions: staticExport ? ['tsx', 'ts', 'static.tsx'] : ['tsx', 'ts', 'dynamic.tsx'],
  poweredByHeader: false,
  turbopack: { rules: { '*.md': { type: 'text' } } },
  transpilePackages: ['@ut-dining/core'],
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  ...(staticExport
    ? {}
    : { redirects: async () => [{ source: '/faq', destination: '/', permanent: true }] }),
};

export default nextConfig;
