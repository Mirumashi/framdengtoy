const isGithubPages = process.env.GITHUB_PAGES === 'true';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  experimental: {
    optimizePackageImports: ['lucide-react', 'framer-motion'],
  },
  ...(isGithubPages
    ? {
        output: 'export',
        images: { unoptimized: true },
        basePath: '/framdengtoy',
        assetPrefix: '/framdengtoy/',
      }
    : {
        async rewrites() {
          return [
            {
              source: '/api/v1/:path*',
              destination: 'http://localhost:8000/api/v1/:path*',
            },
          ];
        },
      }),
};

export default nextConfig;
