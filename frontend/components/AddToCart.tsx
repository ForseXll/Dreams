'use client';
import { LoaderCircleIcon, ShoppingCartIcon } from 'lucide-react';
import { Button } from './ui/button';

import { useState } from 'react';
import { toast } from 'sonner';
import Error from './ErrorMessage';
import { useAppState } from '../lib/appState';

interface AddToCartProps {
  variant?: 'primary' | 'secondary';
  className?: string;
  children?: React.ReactNode;
  id: number | string;
}

export default function AddToCart({ children, className, id, variant }: AddToCartProps) {
  const app = useAppState();
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    try {
      setError(null);
      setLoading(true);
      await app.addToCart(id);
      toast.success('Added to cart');
    } catch (nextError) {
      setError(nextError as Error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Error error={error || undefined} />
      <Button
        variant={variant}
        className={className}
        onClick={handleClick}
        disabled={loading || app.checkingOut}
      >
        <span className="flex items-center justify-center gap-2">
          {loading ? (
            <>
              <LoaderCircleIcon aria-hidden="true" size={18} className="h-5 w-5 animate-spin" />
              Adding...
            </>
          ) : (
            <>
              <ShoppingCartIcon aria-hidden="true" size={18} />
              {children || 'Add to Cart'}
            </>
          )}
        </span>
      </Button>
    </>
  );
}
