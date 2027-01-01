'use client';
import { ImageIcon } from 'lucide-react';

import Image from './CatalogImage';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import ErrorMessage from './ErrorMessage';
import StateMessage from './StateMessage';
import TimeText from './TimeText';
import type { Order, OrderItem } from '../lib/api/types';
import { cardVariants, typographyClasses, cn } from '../lib/ui';
import formatMoney from '../lib/formatMoney';
import { listOrders } from '../lib/api';

export default function OrderList() {
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    let active = true;

    const fetchOrders = async () => {
      try {
        setError(null);
        setLoading(true);
        const response = await listOrders();

        if (active) {
          setOrders(response);
        }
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

    fetchOrders();

    return () => {
      active = false;
    };
  }, []);

  if (error) {
    return <ErrorMessage error={error} />;
  }

  if (loading) {
    return (
      <StateMessage
        title="Loading orders"
        description="Gathering your order history and recently completed checkouts."
        tone="muted"
      />
    );
  }

  if (!orders.length) {
    return (
      <StateMessage
        title="No orders yet"
        description="Once you complete a checkout, your order history will show up here."
        tone="muted"
      />
    );
  }

  return (
    <section className="grid gap-6">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="space-y-2">
          <h1 className={typographyClasses.h1}>Orders</h1>
          <p className={cn(typographyClasses.body, typographyClasses.muted)}>
            Review completed purchases, recent activity, and the items attached to each order.
          </p>
        </div>
        <div
          className={cn(cardVariants({ variant: 'default', size: 'sm' }), 'lg:justify-self-end')}
        >
          <p
            className={cn(
              typographyClasses.small,
              typographyClasses.muted,
              'm-0 text-xs font-semibold uppercase tracking-wider',
            )}
          >
            Total orders
          </p>
          <p className={cn('m-0 mt-1 font-semibold', typographyClasses.body)}>
            {orders.length} order{orders.length === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      <ul className="grid list-none gap-6 p-0">
        {orders.map((order) => (
          <li
            className={cn(cardVariants({ variant: 'interactive' }), 'list-none p-5 sm:p-6')}
            key={order.id}
          >
            <Link href={{ pathname: '/order', query: { id: order.id } }}>
              <div className="grid gap-5">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {[
                    {
                      label: 'Items',
                      value: String(
                        order.orderItems.reduce(
                          (total: number, item: OrderItem) => total + item.quantity,
                          0,
                        ),
                      ),
                    },
                    {
                      label: 'Products',
                      value: String(order.orderItems.length),
                    },
                    {
                      label: 'Placed',
                      value: <TimeText mode="relative" value={order.createdAt} />,
                    },
                    {
                      label: 'Total',
                      value: formatMoney(order.total),
                    },
                  ].map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-alt)] px-4 py-2"
                    >
                      <p
                        className={cn(
                          typographyClasses.small,
                          typographyClasses.muted,
                          'm-0 text-xs font-semibold uppercase tracking-wider',
                        )}
                      >
                        {stat.label}
                      </p>
                      <p className={cn('m-0 mt-1 font-semibold', typographyClasses.body)}>
                        {stat.value}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="mt-1 grid grid-cols-2 gap-3 md:grid-cols-[repeat(auto-fit,minmax(0,1fr))]">
                  {order.orderItems.map((item: OrderItem) => (
                    <div
                      className="relative h-[200px] w-full overflow-hidden rounded-lg"
                      key={item.id}
                    >
                      {item.image ? (
                        <Image
                          className="object-cover"
                          src={item.image}
                          alt={item.title}
                          fill
                          sizes="(max-width: 768px) 50vw, 200px"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center bg-[var(--color-surface-alt)] text-[var(--color-text-muted)]">
                          <ImageIcon aria-hidden="true" size={24} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
