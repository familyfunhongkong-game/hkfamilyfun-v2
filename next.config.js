/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Public build identity only, no credentials. Netlify COMMIT_REF is build-time.
  env: { HKFF_BUILD_SHA: process.env.COMMIT_REF || process.env.VERCEL_GIT_COMMIT_SHA || '' },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
    unoptimized: process.env.NODE_ENV === 'development',
  },
  redirects: async () => [
    {
      source: '/activities',
      destination: '/events',
      permanent: true,
    },
    {
      source: '/activities/:path*',
      destination: '/events/:path*',
      permanent: true,
    },
    {
      source: '/activity/:path*',
      destination: '/events/:path*',
      permanent: true,
    },
    {
      source: '/hk-family-fun-merchant-join.html',
      destination: '/merchant-join',
      permanent: true,
    },
  ],
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        {
          key: 'X-Content-Type-Options',
          value: 'nosniff',
        },
        {
          key: 'X-Frame-Options',
          value: 'SAMEORIGIN',
        },
        {
          key: 'Referrer-Policy',
          value: 'strict-origin-when-cross-origin',
        },
        {
          key: 'Permissions-Policy',
          value: 'camera=(), microphone=(), geolocation=(self)',
        },
      ],
    },
  ],
};

module.exports = nextConfig;
