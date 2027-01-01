'use client';
import { ImageIcon, MinusIcon, PlusIcon } from 'lucide-react';
import { Button } from './ui/button';

import Image from './CatalogImage';
import { useState } from 'react';
import formatMoney from '../lib/formatMoney';
import { cn, typographyClasses, badgeVariants } from '../lib/ui';
import { useAppState } from '../lib/appState';
import type { CartItem as CartItemType } from '../lib/api/types';
import RemoveFromCart from './RemovefromCart';

interface CartItemProps {
  cartItem: CartItemType;
}

export default function CartItem({ cartItem }: CartItemProps) {
  const app = useAppState();
  const [updating, setUpdating] = useState(false);

  if (!cartItem.item) {
    return (
      <li className="flex items-center justify-between border-b border-[var(--color-border)] py-4">
        <span className={cn(typographyClasses.body, typographyClasses.muted)}>
          This item doesn&apos;t exist anymore.
        </span>
        <RemoveFromCart id={cartItem.id} />
      </li>
    );
  }

  const handleQuantityChange = async (newQuantity: number) => {
    setUpdating(true);
    try {
      await app.updateCartItemQuantity(cartItem.id, newQuantity, cartItem.quantity);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <li className="flex items-center gap-2 sm:gap-4 border-b border-[var(--color-border)] py-5">
      <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-[var(--color-border)] sm:h-24 sm:w-24">
        {cartItem.item.image ? (
          <Image
            className="object-cover"
            src={cartItem.item.image}
            alt={cartItem.item.title}
            fill
            sizes="96px"
          />
        ) : (
          <div className="flex h-full items-center justify-center bg-[var(--color-surface-alt)] text-[var(--color-text-muted)]">
            <ImageIcon aria-hidden="true" size={24} />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <h3 className={cn('m-0 truncate font-semibold', typographyClasses.body, 'leading-snug')}>
          {cartItem.item.title}
        </h3>
        <p className="m-0 mt-1 font-semibold text-[var(--color-text)]">
          {formatMoney(cartItem.item.price * cartItem.quantity)}
        </p>
        <div className="mt-2 flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            className="h-8 w-8 min-w-8 shrink-0 p-0"
            onClick={() => handleQuantityChange(cartItem.quantity - 1)}
            disabled={app.checkingOut || updating || cartItem.quantity <= 1}
            aria-label="Decrease quantity"
          >
            <MinusIcon aria-hidden="true" size={14} />
          </Button>
          <span
            className={cn(
              badgeVariants({ variant: 'default' }),
              'min-w-7 justify-center tabular-nums',
            )}
          >
            {cartItem.quantity}
          </span>
          <Button
            variant="secondary"
            size="sm"
            className="h-8 w-8 min-w-8 shrink-0 p-0"
            onClick={() => handleQuantityChange(cartItem.quantity + 1)}
            disabled={app.checkingOut || updating}
            aria-label="Increase quantity"
          >
            <PlusIcon aria-hidden="true" size={14} />
          </Button>
        </div>
      </div>
      <div className="shrink-0 self-start">
        <RemoveFromCart id={cartItem.id} />
      </div>
    </li>
  );
}
