// `npm run build:demo` makes the public demo: static pages with sample data, served from /Meridian on GitHub Pages.
const demo = process.env.NEXT_PUBLIC_DEMO === '1';
const api = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // lib/demo-data.ts reads the sample fleet from prisma/, outside this app.
  experimental: { externalDir: true },
  ...(demo
    ? { output: 'export', basePath: '/Meridian', trailingSlash: true, distDir: '.next-demo' }
    : {
        // Files named *.real.tsx are the pages of the real app only: the demo has no accounts.
        pageExtensions: ['real.tsx', 'real.ts', 'tsx', 'ts'],
        // Browsers reach the API through this app, so the session cookie belongs to one address.
        rewrites: async () => [{ source: '/api/:path*', destination: `${api}/:path*` }],
      }),
};

export default nextConfig;
