'use client';
import { ImageIcon, ArrowLeftIcon } from 'lucide-react';
import Link from 'next/link';
import { Skeleton } from './ui/skeleton';

import Image from './CatalogImage';
import { useEffect, useState } from 'react';
import AddToCart from './AddToCart';
import ErrorMessage from './ErrorMessage';
import StateMessage from './StateMessage';
import type { Item as ItemType } from '../lib/api/types';
import formatMoney from '../lib/formatMoney';
import { typographyClasses } from '../lib/ui';
import { getItem } from '../lib/api';

interface SingleItemProps {
  id: number | string;
}

export default function SingleItem({ id }: SingleItemProps) {
  const [error, setError] = useState<Error | null>(null);
  const [item, setItem] = useState<ItemType | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const fetchItem = async () => {
      try {
        setError(null);
        setLoading(true);
        const response = await getItem(id);

        if (active) {
          setItem(response);
        }
      } catch (nextError) {
        if (active) {
          setError(nextError as Error);
          setItem(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchItem();

    return () => {
      active = false;
    };
  }, [id]);

  const layout = 'grid items-start gap-6 sm:grid-cols-[3fr_2fr] lg:gap-12';
  const frame =
    'relative grid aspect-[4/5] max-h-[70vh] w-full place-items-center overflow-hidden rounded-lg bg-muted';
  if (loading)
    return (
      <div aria-busy="true" className={layout}>
        <Skeleton className={frame} />
        <Skeleton className="h-32" />
      </div>
    );
  if (error) {
    return <ErrorMessage error={error} />;
  }

  if (!item) {
    return (
      <StateMessage
        title="Item not found"
        description={`No item could be found for ${id}. It may have been removed or the link may be incomplete.`}
        tone="danger"
      />
    );
  }

  return (
    <article>
      <Link
        href="/shop"
        className="mb-5 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeftIcon size={16} />
        Back to shop
      </Link>
      <div className={layout}>
        <div className={frame}>
          {item.largeImage || item.image ? (
            <Image
              src={item.largeImage || item.image}
              alt={item.title}
              fill
              priority
              sizes="(max-width: 639px) 100vw, 60vw"
              className="object-contain"
            />
          ) : (
            <ImageIcon aria-label="No image available" />
          )}
        </div>
        <div className="grid min-w-0 gap-5 md:pt-6">
          <h1 className={typographyClasses.h1}>{item.title}</h1>
          <p className="text-xl font-medium tabular-nums">{formatMoney(item.price)}</p>
          {item.description && (
            <p className="whitespace-pre-line text-base leading-relaxed text-muted-foreground">
              {item.description}
            </p>
          )}
          <AddToCart id={item.id} className="h-12 w-full" />
        </div>
      </div>
    </article>
  );
}
