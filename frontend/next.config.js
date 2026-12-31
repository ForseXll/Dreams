// eslint-disable-next-line @typescript-eslint/no-require-imports -- This Next.js config uses CommonJS.
const [thumbnail, ...deviceSizes] = require('./lib/imageWidths.json');
const transformations = process.env.NEXT_PUBLIC_IMAGE_TRANSFORMATIONS ?? 'true';
if (!['true', 'false'].includes(transformations)) {
  throw new Error('NEXT_PUBLIC_IMAGE_TRANSFORMATIONS must be true or false');
}
const imageOrigin = process.env.NEXT_PUBLIC_IMAGE_ORIGIN || 'https://dreams-images.dev-lab-50c12166.workers.dev';
if (!imageOrigin.startsWith('https://') || new URL(imageOrigin).origin !== imageOrigin) {
  throw new Error('NEXT_PUBLIC_IMAGE_ORIGIN must be an HTTPS origin without a trailing slash');
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['localhost', '127.0.0.1'],
  env: {
    NEXT_PUBLIC_IMAGE_ORIGIN: imageOrigin,
    NEXT_PUBLIC_IMAGE_TRANSFORMATIONS: transformations,
  },
  images: {
    // Keep srcset descriptors aligned with the actual Cloudflare variants.
    ...(transformations === 'true' ? { deviceSizes, imageSizes: [thumbnail] } : {}),
    remotePatterns: [
      { protocol: 'https', hostname: new URL(imageOrigin).hostname, pathname: '/items/**', search: '' },
    ],
  },
  reactStrictMode: true,
};

module.exports = nextConfig;
