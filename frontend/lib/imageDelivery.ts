import widths from './imageWidths.json';

const origin = process.env.NEXT_PUBLIC_IMAGE_ORIGIN;

export function isManagedImage(src: string) {
  return !!origin && src.startsWith(origin + '/') &&
    /^items\/[a-f0-9-]{32,64}\/(?:v\d+\/)?original\.(jpg|jpeg|png|webp|gif|avif)$/.test(src.slice(origin.length + 1));
}

export function cloudflareLoader({ src, width }: { src: string; width: number }) {
  if (!origin || !isManagedImage(src)) return src;
  const size = widths.find(candidate => candidate >= width) ?? widths[widths.length - 1];
  return origin + '/cdn-cgi/image/width=' + size + ',fit=scale-down,format=auto' + src.slice(origin.length);
}
