'use client';
import { CircleHelpIcon, HouseIcon, ShoppingCartIcon } from 'lucide-react';

import Link from 'next/link';
import { buttonVariants, typographyClasses, cn } from '../lib/ui';

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4">
      <div className="text-center">
        <div className="mx-auto mb-8 flex h-24 w-24 items-center justify-center rounded-full bg-[var(--color-surface-alt)]">
          <CircleHelpIcon aria-hidden="true" size={48} className="text-[var(--color-text-muted)]" />
        </div>

        <h1 className={cn(typographyClasses.h1, 'mb-4')}>Page not found</h1>
        <p className={cn(typographyClasses.body, typographyClasses.muted, 'mx-auto max-w-md')}>
          The page you&apos;re looking for doesn&apos;t exist or has been moved. Try searching for
          what you need or head back to the storefront.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <div>
            <Link href="/" className={buttonVariants({ variant: 'primary', size: 'lg' })}>
              <span className="flex items-center gap-2">
                <HouseIcon aria-hidden="true" size={20} />
                Back to Store
              </span>
            </Link>
          </div>
          <div>
            <Link href="/shop" className={buttonVariants({ variant: 'secondary', size: 'lg' })}>
              <span className="flex items-center gap-2">
                <ShoppingCartIcon aria-hidden="true" size={20} />
                Browse Products
              </span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
