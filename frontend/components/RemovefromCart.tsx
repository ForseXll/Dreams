'use client';
import { Tooltip, TooltipContent, TooltipTrigger } from './ui/tooltip';
import { XIcon } from 'lucide-react';
import { Button } from './ui/button';

import { useState } from 'react';
import ErrorMessage from './ErrorMessage';

import { useAppState } from '../lib/appState';

interface RemoveFromCartProps {
  className?: string;
  id: number | string;
}

export default function RemoveFromCart({ id }: RemoveFromCartProps) {
  const app = useAppState();
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(false);

  const remove = async () => {
    setLoading(true);

    try {
      setError(null);
      await app.removeFromCart(id);
    } catch (nextError) {
      setError(nextError as Error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <ErrorMessage error={error || undefined} />
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 rounded-lg text-[var(--color-text-muted)] hover:bg-[var(--color-danger-light)] hover:text-[var(--color-danger)]"
            onClick={remove}
            disabled={loading || app.checkingOut}
            aria-label="Remove from cart"
          >
            <XIcon aria-hidden="true" size={16} />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Remove from cart</TooltipContent>
      </Tooltip>
    </>
  );
}
