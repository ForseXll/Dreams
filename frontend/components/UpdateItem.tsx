'use client';
import { LoaderCircleIcon, SaveIcon } from 'lucide-react';
import { Button } from './ui/button';
import { Field } from './ui/field';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import ErrorMessage from './ErrorMessage';
import StateMessage from './StateMessage';
import { cardVariants, typographyClasses, cn } from '../lib/ui';
import { getItem, updateItem } from '../lib/api';

interface UpdateItemProps {
  id: number | string;
}

export default function UpdateItem({ id }: UpdateItemProps) {
  const router = useRouter();
  const [description, setDescription] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [itemLoading, setItemLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [price, setPrice] = useState(0);
  const [title, setTitle] = useState('');

  useEffect(() => {
    let active = true;

    const fetchItem = async () => {
      try {
        setError(null);
        setItemLoading(true);
        const item = await getItem(id);

        if (!active || !item) {
          return;
        }

        setDescription(item.description || '');
        setPrice(item.price || 0);
        setTitle(item.title || '');
      } catch (nextError) {
        if (active) {
          setError(nextError as Error);
        }
      } finally {
        if (active) {
          setItemLoading(false);
        }
      }
    };

    fetchItem();

    return () => {
      active = false;
    };
  }, [id]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    try {
      setError(null);
      setLoading(true);
      await updateItem(id, { title, description, price: Number(price) });
      router.push('/');
      router.refresh();
    } catch (nextError) {
      setError(nextError as Error);
    } finally {
      setLoading(false);
    }
  };

  if (itemLoading) {
    return (
      <StateMessage
        title="Loading item"
        description="Retrieving the current item fields before editing."
        tone="muted"
      />
    );
  }

  return (
    <form
      className={cn(cardVariants({ variant: 'default' }), 'max-w-3xl mx-auto p-8')}
      onSubmit={handleSubmit}
    >
      <ErrorMessage error={error || undefined} />

      <fieldset className="space-y-8" disabled={loading} aria-busy={loading}>
        {/* Header */}
        <div className="space-y-2">
          <h2 className={cn(typographyClasses.h2)}>Update Item</h2>
          <p className={cn(typographyClasses.body, typographyClasses.muted)}>
            Adjust the title, price, or description and keep the current item listing in place.
          </p>
        </div>

        {/* Status Messages */}

        {loading && (
          <div
            className={cn(
              cardVariants({ variant: 'default', size: 'sm' }),
              'border-l-4 border-l-[var(--color-success)] bg-[var(--color-success-light)]',
            )}
          >
            <div className="flex items-center gap-2 text-[var(--color-success)]">
              <LoaderCircleIcon aria-hidden="true" size={18} className="animate-spin h-4 w-4" />
              Saving your changes...
            </div>
          </div>
        )}

        {/* Title Input */}
        <Field
          id="title"
          label="Title"
          value={title}
          onChange={setTitle}
          placeholder="Enter item title"
          required
          disabled={loading}
        />

        {/* Price Input */}
        <Field
          id="price"
          label="Price"
          type="number"
          value={price}
          onChange={(val) => setPrice(Number(val))}
          placeholder="0.00"
          required
          disabled={loading}
        />

        {/* Description Textarea */}
        <Field
          type="textarea"
          id="description"
          label="Description"
          value={description}
          onChange={setDescription}
          placeholder="Enter item description"
          required
          disabled={loading}
          rows={6}
        />

        {/* Submit Button */}
        <div className="pt-4">
          <Button size="lg" className="w-full" type="submit" disabled={loading}>
            <span className="flex items-center justify-center gap-2">
              {loading ? (
                <>
                  <LoaderCircleIcon aria-hidden="true" size={18} className="animate-spin h-5 w-5" />
                  Saving changes...
                </>
              ) : (
                <>
                  <SaveIcon aria-hidden="true" size={20} />
                  Save changes
                </>
              )}
            </span>
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
