'use client';
import { ImageIcon, LoaderCircleIcon, SearchIcon } from 'lucide-react';
import { Input } from './ui/input';

import debounce from 'lodash.debounce';
import Image from './CatalogImage';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Item } from '../lib/api/types';
import { listItems } from '../lib/api';
import { cardVariants, inputVariants, cn } from '../lib/ui';

export default function Search() {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [inputValue, setInputValue] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const trimmedValue = inputValue.trim();

  const runSearch = useMemo(
    () =>
      debounce(async (searchTerm: string) => {
        const nextTerm = searchTerm.trim();

        if (!nextTerm) {
          setItems([]);
          setHighlightedIndex(-1);
          setLoading(false);
          return;
        }

        setLoading(true);

        try {
          const response = await listItems({ search: nextTerm, take: 5 });
          setItems(response.items);
          setHighlightedIndex(response.items.length ? 0 : -1);
          setIsOpen(true);
        } finally {
          setLoading(false);
        }
      }, 350),
    [],
  );

  useEffect(() => {
    return () => runSearch.cancel();
  }, [runSearch]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (item: Item) => {
    setIsOpen(false);
    setInputValue(item.title);
    router.push(`/item?id=${item.id}`);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setIsOpen(false);
      return;
    }

    if (!isOpen || !items.length) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIndex((current) => (current + 1) % items.length);
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex((current) => (current <= 0 ? items.length - 1 : current - 1));
    }

    if (event.key === 'Enter' && highlightedIndex >= 0) {
      event.preventDefault();
      handleSelect(items[highlightedIndex]);
    }
  };

  return (
    <div className="relative mx-auto w-full max-w-lg" ref={containerRef}>
      <div className="relative">
        {/* Search Icon */}
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-[var(--color-text-muted)]">
          <SearchIcon aria-hidden="true" size={17} />
        </span>

        <Input
          type="search"
          aria-label="Search items"
          placeholder="Search items"
          id="search"
          className={cn(
            inputVariants({ size: 'md' }),
            'w-full pl-10 pr-4 transition-colors duration-150',
            isOpen && 'ring-2 ring-[var(--color-accent)]',
          )}
          value={inputValue}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          onChange={(event) => {
            const nextValue = event.target.value;
            setInputValue(nextValue);
            runSearch(nextValue);
          }}
        />

        {/* Loading Indicator */}

        {loading && (
          <span className="absolute top-1/2 right-4 -translate-y-1/2">
            <LoaderCircleIcon
              aria-hidden="true"
              size={18}
              className="animate-spin h-5 w-5 text-[var(--color-accent)]"
            />
          </span>
        )}

        {/* Dropdown Results */}

        {isOpen && (
          <div
            className={cn(
              cardVariants({ variant: 'elevated' }),
              'absolute left-0 top-[calc(100%+0.8rem)] z-50 w-full p-0',
            )}
            role="listbox"
          >
            {/* Empty State */}
            {!trimmedValue && !loading && (
              <div className="px-4 py-3 text-[var(--color-text-muted)]">
                Start typing to search the catalog.
              </div>
            )}

            {/* Loading State */}
            {loading && (
              <div className="px-4 py-3 text-[var(--color-text-muted)]">
                <div className="flex items-center gap-2">
                  <LoaderCircleIcon aria-hidden="true" size={18} className="animate-spin h-4 w-4" />
                  Searching items...
                </div>
              </div>
            )}

            {/* Results */}
            {items.map((item, index) => (
              <div
                className={cn(
                  'flex items-center gap-3 border-b border-[var(--color-border)] px-4 py-3 last:border-b-0 cursor-pointer transition-colors',
                  index === highlightedIndex
                    ? 'bg-[var(--color-surface-alt)]'
                    : 'bg-[var(--color-surface-elevated)]',
                )}
                key={item.id}
                role="option"
                aria-selected={index === highlightedIndex}
                onMouseEnter={() => setHighlightedIndex(index)}
                onMouseDown={(event) => {
                  event.preventDefault();
                  handleSelect(item);
                }}
              >
                {/* Item Image */}
                {item.image ? (
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg">
                    <Image
                      className="object-cover"
                      src={item.image}
                      alt={item.title}
                      fill
                      sizes="48px"
                    />
                  </div>
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[var(--color-surface-alt)] text-[var(--color-text-muted)]">
                    <ImageIcon aria-hidden="true" size={17} />
                  </div>
                )}

                {/* Item Title */}
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-[var(--color-text)]">
                    {item.title}
                  </div>
                  {item.description && (
                    <div className="truncate text-sm text-[var(--color-text-muted)]">
                      {item.description.slice(0, 50)}...
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* No Results */}
            {trimmedValue && !items.length && !loading && (
              <div className="px-4 py-3 text-[var(--color-text-muted)]">
                No items match &quot;{trimmedValue}&quot;.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
