'use client';

import type { ReactNode } from 'react';
import Header from './Header';
import { pageClass, containerClass } from '../lib/ui';

interface PageProps {
  children: ReactNode;
}

export default function Page({ children }: PageProps) {
  return (
    <div className={pageClass}>
      <Header />
      <main className={`${containerClass} py-8 sm:py-10 lg:py-12`}>{children}</main>
    </div>
  );
}
