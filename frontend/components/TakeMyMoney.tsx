'use client';
import { Button } from './ui/button';

import {
  cloneElement,
  isValidElement,
  useState,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from 'react';
import { createCheckoutSession } from '../lib/api';
import { useAppState } from '../lib/appState';
import ErrorMessage from './ErrorMessage';

interface TakeMyMoneyProps {
  children?: ReactNode;
}

export default function TakeMyMoney({ children }: TakeMyMoneyProps) {
  const app = useAppState();
  const [error, setError] = useState<Error | null>(null);

  const startCheckout = async (event?: MouseEvent) => {
    event?.preventDefault();
    if (app.cartBusy) return;
    app.setCheckingOut(true);

    try {
      setError(null);
      const session = await createCheckoutSession();

      if (!session?.url) {
        throw new Error('Unable to start checkout');
      }

      window.location.assign(session.url);
    } catch (err) {
      app.setCheckingOut(false);
      setError(err as Error);
    }
  };

  if (!app.currentUser) {
    return null;
  }

  return (
    <>
      {error && <ErrorMessage error={error} />}

      {isValidElement(children) ? (
        cloneElement(children as ReactElement<{ onClick?: (event: MouseEvent) => void }>, {
          onClick: (event) => {
            startCheckout(event).catch(() => null);
          },
        })
      ) : (
        <Button disabled={app.cartBusy} onClick={(event) => void startCheckout(event)}>
          Check out
        </Button>
      )}
    </>
  );
}
