// `npm run build:demo` makes the public demo: static pages with sample data, served from /Meridian on GitHub Pages.
const demo = process.env.NEXT_PUBLIC_DEMO === '1';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // lib/demo-data.ts reads the sample fleet from prisma/, outside this app.
  experimental: { externalDir: true },
  ...(demo && { output: 'export', basePath: '/Meridian', trailingSlash: true, distDir: '.next-demo' }),
};

export default nextConfig;
