'use client';

import { useEffect, useState } from 'react';
import { perPage } from '../config';
import type { Item as ItemType } from '../lib/api/types';
import { listItems } from '../lib/api';
import { Skeleton } from './ui/skeleton';
import Item from './Item';
import Pagination from './Pagination';
import { typographyClasses } from '../lib/ui';
import StateMessage from './StateMessage';

interface ItemsProps {
  page: number;

  title?: string;
}

export default function Items({ page, title = 'Shop' }: ItemsProps) {
  const [error, setError] = useState<Error | null>(null);
  const [items, setItems] = useState<ItemType[]>([]);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let active = true;

    const fetchItems = async () => {
      try {
        setError(null);
        setLoading(true);
        const response = await listItems({
          skip: page * perPage - perPage,
          take: perPage,
        });

        if (!active || !response) {
          return;
        }

        setItems(response.items);
        setTotal(response.total);
      } catch (nextError) {
        if (active) {
          setError(nextError as Error);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchItems();

    return () => {
      active = false;
    };
  }, [page, revision]);

  if (error)
    return <StateMessage title="Error loading items" description={error.message} tone="danger" />;
  return (
    <section aria-busy={loading} className="grid gap-6">
      <div className="flex items-baseline gap-3">
        <h1 className={typographyClasses.h1}>{title}</h1>
        {!loading && (
          <span className="text-sm text-muted-foreground">
            {total} {total === 1 ? 'item' : 'items'}
          </span>
        )}
      </div>
      {loading || items.length ? (
        <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {loading
            ? Array.from({ length: perPage }, (_, i) => (
                <div key={i} className="space-y-3">
                  <Skeleton className="aspect-[4/5]" />
                  <Skeleton className="h-6 w-3/4" />
                  <Skeleton className="h-5" />
                  <Skeleton className="h-10" />
                </div>
              ))
            : items.map((item) => (
                <Item
                  key={item.id}
                  item={item}
                  onDeleted={() => setRevision((value) => value + 1)}
                />
              ))}
        </div>
      ) : (
        <StateMessage title="No items on this page" />
      )}
      {!loading && <Pagination page={page} count={total} />}
    </section>
  );
}
