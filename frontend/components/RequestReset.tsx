'use client';
import { CircleCheckIcon, LoaderCircleIcon, MailIcon } from 'lucide-react';
import { Button } from './ui/button';
import { Field } from './ui/field';

import { useState } from 'react';
import ErrorMessage from './ErrorMessage';
import { cardVariants, typographyClasses, statusVariants, cn } from '../lib/ui';
import { requestPasswordReset } from '../lib/api';

export default function RequestReset() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    try {
      setError(null);
      setLoading(true);
      setSuccess(false);
      await requestPasswordReset({ email });
      setEmail('');
      setSuccess(true);
    } catch (nextError) {
      setError(nextError as Error);
      setSuccess(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      className={cn(cardVariants({ variant: 'default' }), 'max-w-md mx-auto p-8')}
      method="post"
      onSubmit={handleSubmit}
    >
      <fieldset className="space-y-6" disabled={loading} aria-busy={loading}>
        <div className="space-y-2 text-center">
          <h2 className={typographyClasses.h2}>Reset your password</h2>
          <p className={cn(typographyClasses.body, typographyClasses.muted)}>
            Enter the email on your account and we will send you a reset link.
          </p>
        </div>

        <ErrorMessage error={error || undefined} />

        {loading && (
          <div
            className={cn(
              cardVariants({ variant: 'default', size: 'sm' }),
              'border-l-4 border-l-[var(--color-info)] bg-[var(--color-info-light)]',
            )}
          >
            <div className="flex items-center gap-2 text-[var(--color-info)]">
              <LoaderCircleIcon aria-hidden="true" size={18} className="h-4 w-4 animate-spin" />
              Sending your reset link.
            </div>
          </div>
        )}

        {!error && !loading && success && (
          <div
            className={cn(
              statusVariants({ variant: 'success' }),
              'border-l-4 border-l-[var(--color-success)]',
            )}
          >
            <div className="flex items-center gap-2">
              <CircleCheckIcon
                aria-hidden="true"
                size={20}
                className="shrink-0 text-[var(--color-success)]"
              />
              <span className="font-medium text-[var(--color-success)]">
                Check your email for a password reset link.
              </span>
            </div>
          </div>
        )}

        <Field
          id="reset-email"
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          placeholder="you@example.com"
          required
          disabled={loading}
        />

        <div className="pt-2">
          <Button size="lg" className="w-full" type="submit" disabled={loading}>
            <span className="flex items-center justify-center gap-2">
              {loading ? (
                <>
                  <LoaderCircleIcon aria-hidden="true" size={18} className="h-5 w-5 animate-spin" />
                  Sending link...
                </>
              ) : (
                <>
                  <MailIcon aria-hidden="true" size={20} />
                  Send reset link
                </>
              )}
            </span>
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
