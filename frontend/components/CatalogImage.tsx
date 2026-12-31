'use client';

import Image, { type ImageProps } from 'next/image';
import { useState } from 'react';
import { cloudflareLoader, isManagedImage } from '../lib/imageDelivery';

export default function CatalogImage({ src, alt, ...props }: ImageProps) {
  const [failed, setFailed] = useState<string>();
  if (typeof src !== 'string' || !isManagedImage(src)) {
    return <Image {...props} src={src} alt={alt} />;
  }
  const transform = process.env.NEXT_PUBLIC_IMAGE_TRANSFORMATIONS === 'true' && failed !== src;
  return (
    <Image
      {...props}
      src={src}
      alt={alt}
      loader={transform ? cloudflareLoader : undefined}
      unoptimized={!transform}
      onError={transform ? () => setFailed(src) : props.onError}
    />
  );
}
