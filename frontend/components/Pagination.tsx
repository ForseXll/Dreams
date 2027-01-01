import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import Link from 'next/link';
import { perPage } from '../config';
import { Button } from './ui/button';

export default function Pagination({ count, page }: { count: number; page: number }) {
  const pages = Math.max(1, Math.ceil(count / perPage));
  if (pages === 1 && page === 1) return null;
  function control(target: number, label: string, icon: React.ReactNode) {
    return target < 1 || target > pages ? (
      <Button variant="ghost" size="icon" aria-label={label} disabled>
        {icon}
      </Button>
    ) : (
      <Button variant="ghost" size="icon" asChild>
        <Link aria-label={label} href={{ pathname: '/shop', query: { page: target } }}>
          {icon}
        </Link>
      </Button>
    );
  }
  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-center gap-3 border-t pt-5 text-sm text-muted-foreground"
    >
      {control(Math.min(page - 1, pages), 'Previous page', <ChevronLeftIcon size={18} />)}
      <span className="tabular-nums">
        Page {page} of {pages}
      </span>
      {control(page + 1, 'Next page', <ChevronRightIcon size={18} />)}
    </nav>
  );
}
