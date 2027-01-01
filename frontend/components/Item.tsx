'use client';
import { useState, useRef } from 'react';
import { EllipsisIcon, ImageIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import Image from './CatalogImage';
import Link from 'next/link';
import AddToCart from './AddToCart';
import DeleteItem from './DeleteItem';
import type { Item as ItemType } from '../lib/api/types';
import formatMoney from '../lib/formatMoney';
import { Button } from './ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from './ui/dropdown-menu';

interface ItemProps {
  item: ItemType;
  onDeleted: () => void;
}

export default function Item({ item, onDeleted }: ItemProps) {
  const [confirming, setConfirming] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <article className="flex min-w-0 flex-col">
      <Link href={{ pathname: '/item', query: { id: item.id } }} className="group">
        <div className="relative grid aspect-[4/5] place-items-center overflow-hidden rounded-lg bg-muted">
          {item.image ? (
            <Image
              className="object-cover"
              src={item.image}
              alt={item.title}
              fill
              sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 290px"
            />
          ) : (
            <ImageIcon className="text-muted-foreground" />
          )}
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-3">
          <h2 className="truncate font-medium group-hover:underline underline-offset-4">
            {item.title}
          </h2>
          <span className="text-sm tabular-nums">{formatMoney(item.price)}</span>
        </div>
      </Link>
      <p className="mt-1 mb-4 line-clamp-2 text-sm text-muted-foreground">{item.description}</p>
      <div className="mt-auto flex items-center gap-2">
        <AddToCart id={item.id} variant="secondary" className="flex-1" />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              ref={trigger}
              variant="ghost"
              size="icon"
              aria-label={`Actions for ${item.title}`}
            >
              <EllipsisIcon size={18} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            onCloseAutoFocus={(event) => {
              if (confirming) event.preventDefault();
            }}
          >
            <DropdownMenuItem asChild>
              <Link href={{ pathname: '/update', query: { id: item.id } }}>
                <PencilIcon />
                Edit
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem variant="destructive" onSelect={() => setConfirming(true)}>
              <Trash2Icon />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <DeleteItem
        id={item.id}
        title={item.title}
        open={confirming}
        onClose={() => setConfirming(false)}
        restoreFocus={() => trigger.current?.focus()}
        onDeleted={onDeleted}
      />
    </article>
  );
}
