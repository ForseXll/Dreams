'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MenuIcon, ShoppingBagIcon } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import CartCount from './CartCount';
import SignOut from './SignOut';
import { useAppState } from '../lib/appState';
import { Button } from './ui/button';
import { cn } from '../lib/utils';

export default function Nav() {
  const app = useAppState();
  const pathname = usePathname();
  const accountLinks = ['Sell', 'Orders', 'Account'];
  const links = app.currentUser ? ['Shop', ...accountLinks] : ['Shop', 'Sign In'];
  const linkClass =
    'px-2 py-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground';
  return (
    <nav aria-label="Main" className="flex flex-wrap items-center justify-end gap-x-1">
      {links.map((label) => {
        const href = label === 'Sign In' ? '/signup' : '/' + label.toLowerCase();
        const active = pathname === href || (pathname === '/' && href === '/shop');
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              linkClass,
              accountLinks.includes(label) && 'hidden sm:inline-flex',
              active && 'text-foreground',
            )}
          >
            {label}
          </Link>
        );
      })}
      {app.currentUser && (
        <>
          <SignOut className={cn(linkClass, 'hidden sm:inline-flex')} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Menu" className="sm:hidden">
                <MenuIcon size={18} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {accountLinks.map((label) => (
                <DropdownMenuItem asChild key={label}>
                  <Link href={'/' + label.toLowerCase()}>{label}</Link>
                </DropdownMenuItem>
              ))}
              <DropdownMenuItem onSelect={() => void app.logout()}>Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            id="cart-trigger"
            variant="ghost"
            className="px-2"
            aria-haspopup="dialog"
            aria-expanded={app.cartOpen}
            onClick={app.toggleCart}
          >
            <ShoppingBagIcon size={18} /> Cart <CartCount count={app.cartCount} />
          </Button>
        </>
      )}
    </nav>
  );
}
