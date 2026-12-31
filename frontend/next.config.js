const imageOrigin = process.env.NEXT_PUBLIC_IMAGE_ORIGIN || 'https://dreams-images.dev-lab-50c12166.workers.dev';
if (!imageOrigin.startsWith('https://') || new URL(imageOrigin).origin !== imageOrigin) {
  throw new Error('NEXT_PUBLIC_IMAGE_ORIGIN must be an HTTPS origin without a trailing slash');
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['localhost', '127.0.0.1'],
  env: { NEXT_PUBLIC_IMAGE_ORIGIN: imageOrigin },
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: new URL(imageOrigin).hostname, pathname: '/items/**', search: '' },
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
      {
        protocol: 'https',
        hostname: 'example.com',
      },
    ],
  },
  reactStrictMode: true,
};

module.exports = nextConfig;
