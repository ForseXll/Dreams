'use client';
import { ArrowRightIcon, LoaderCircleIcon, UploadIcon, XIcon } from 'lucide-react';
import { Button } from './ui/button';
import { Field } from './ui/field';

import Image from './CatalogImage';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import ErrorMessage from './ErrorMessage';
import { cardVariants, typographyClasses, cn } from '../lib/ui';
import { createItem, uploadCatalogImage } from '../lib/api';

export default function CreateItem() {
  const router = useRouter();
  const [description, setDescription] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [image, setImage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [largeImage, setLargeImage] = useState('');
  const [price, setPrice] = useState(0);
  const [title, setTitle] = useState('');
  const [dragActive, setDragActive] = useState(false);

  const isBusy = isSaving || isUploadingImage;

  const uploadFile = async (file: File) => {
    setError(null);
    setIsUploadingImage(true);

    try {
      const uploaded = await uploadCatalogImage(file);
      setImage(uploaded.image);
      setLargeImage(uploaded.largeImage);
    } catch (nextError) {
      setError(nextError as Error);
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || !files[0]) return;
    await uploadFile(files[0]);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await uploadFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    try {
      setError(null);
      setIsSaving(true);
      const item = await createItem({
        title,
        description,
        image,
        largeImage,
        price: Number(price),
      });
      router.push(`/item?id=${item?.id}`);
      router.refresh();
    } catch (nextError) {
      setError(nextError as Error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form
      className={cn(cardVariants({ variant: 'default' }), 'max-w-3xl mx-auto p-8')}
      onSubmit={handleSubmit}
    >
      <ErrorMessage error={error || undefined} />

      <fieldset className="space-y-8" disabled={isBusy} aria-busy={isBusy}>
        {/* Header */}
        <div className="space-y-2">
          <h2 className={cn(typographyClasses.h2)}>Create Item</h2>
          <p className={cn(typographyClasses.body, typographyClasses.muted)}>
            Add a catalog item with a title, one product image, a price, and a short description.
          </p>
        </div>

        {/* Status Messages */}

        {isUploadingImage && (
          <div
            className={cn(
              cardVariants({ variant: 'default', size: 'sm' }),
              'border-l-4 border-l-[var(--color-info)] bg-[var(--color-info-light)]',
            )}
          >
            <div className="flex items-center gap-2 text-[var(--color-info)]">
              <LoaderCircleIcon aria-hidden="true" size={18} className="animate-spin h-4 w-4" />
              Uploading your image...
            </div>
          </div>
        )}

        {isSaving && (
          <div
            className={cn(
              cardVariants({ variant: 'default', size: 'sm' }),
              'border-l-4 border-l-[var(--color-success)] bg-[var(--color-success-light)]',
            )}
          >
            <div className="flex items-center gap-2 text-[var(--color-success)]">
              <LoaderCircleIcon aria-hidden="true" size={18} className="animate-spin h-4 w-4" />
              Saving your item...
            </div>
          </div>
        )}

        {/* Image Upload */}
        <div className="space-y-2">
          <label className={cn('block text-sm font-semibold', typographyClasses.muted)}>
            Product Image
          </label>

          <div
            className={cn(
              'relative rounded-xl border-2 border-dashed p-8 transition-colors duration-150',
              dragActive
                ? 'border-[var(--color-accent)] bg-[var(--color-accent-light)]'
                : 'border-[var(--color-border)] bg-[var(--color-surface-alt)] hover:border-[var(--color-border-strong)]',
            )}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
            <input
              className="absolute inset-0 cursor-pointer opacity-0"
              type="file"
              id="file"
              name="file"
              accept="image/*"
              required={!image}
              onChange={handleFileChange}
            />

            {image ? (
              <div className="relative h-56 w-full overflow-hidden rounded-lg">
                <Image
                  className="object-cover"
                  src={image}
                  alt="Upload Preview"
                  fill
                  sizes="(max-width: 768px) 100vw, 768px"
                />
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="absolute top-2 right-2"
                  onClick={() => {
                    setImage('');
                    setLargeImage('');
                  }}
                >
                  <XIcon aria-hidden="true" size={16} />
                </Button>
              </div>
            ) : (
              <div className="text-center">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-surface)]">
                  <UploadIcon
                    aria-hidden="true"
                    size={24}
                    className="text-[var(--color-text-muted)]"
                  />
                </div>
                <p className={cn(typographyClasses.body, 'font-medium')}>
                  Drop an image here, or click to select
                </p>
                <p className={cn(typographyClasses.small, typographyClasses.muted, 'mt-1')}>
                  Supports JPG, PNG, WebP up to 5MB
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Title Input */}
        <Field
          id="title"
          label="Title"
          value={title}
          onChange={setTitle}
          placeholder="Enter a descriptive title"
          required
          disabled={isBusy}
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
          disabled={isBusy}
          helper="Enter the price in dollars"
        />

        {/* Description Textarea */}
        <Field
          type="textarea"
          id="description"
          label="Description"
          value={description}
          onChange={setDescription}
          placeholder="Describe your item in detail..."
          required
          disabled={isBusy}
          rows={6}
          helper="Minimum 10 characters recommended"
        />

        {/* Submit Button */}
        <div className="pt-4">
          <Button size="lg" className="w-full" type="submit" disabled={isBusy}>
            <span className="flex items-center justify-center gap-2">
              {isSaving ? (
                <>
                  <LoaderCircleIcon aria-hidden="true" size={18} className="animate-spin h-5 w-5" />
                  Saving item...
                </>
              ) : (
                <>
                  <ArrowRightIcon aria-hidden="true" size={20} />
                  Create item
                </>
              )}
            </span>
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
