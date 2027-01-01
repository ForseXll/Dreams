'use client';

import Link from 'next/link';
import Cart from './Cart';
import Nav from './Nav';
import Search from './Search';
import { containerClass, headerClass } from '../lib/ui';

export default function Header() {
  return (
    <>
      <header className={headerClass}>
        <div
          className={`${containerClass} grid grid-cols-[auto_1fr] items-center gap-3 py-3 lg:grid-cols-[auto_1fr_auto] lg:gap-10 lg:py-4`}
        >
          <Link href="/" className="text-2xl font-semibold tracking-tight">
            Dreams
          </Link>
          <div className="col-span-2 row-start-2 lg:col-span-1 lg:row-auto">
            <Search />
          </div>
          <Nav />
        </div>
      </header>
      <Cart />
    </>
  );
}
