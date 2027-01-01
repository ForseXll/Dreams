'use client';
import { LoaderCircleIcon, ShieldIcon } from 'lucide-react';
import { Button } from './ui/button';
import { Field } from './ui/field';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import ErrorMessage from './ErrorMessage';
import { cardVariants, typographyClasses, cn } from '../lib/ui';
import { resetPassword } from '../lib/api';

interface ResetProps {
  resetToken: string;
}

export default function Reset({ resetToken }: ResetProps) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<Error | { message: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (password !== confirmPassword) {
      setError({ message: 'Passwords do not match' });
      return;
    }

    try {
      setError(null);
      setLoading(true);
      await resetPassword({ token: resetToken, password });
      setPassword('');
      setConfirmPassword('');
      router.push('/signup');
    } catch (nextError) {
      setError(nextError as Error);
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
          <h2 className={typographyClasses.h2}>Choose a new password</h2>
          <p className={cn(typographyClasses.body, typographyClasses.muted)}>
            Enter the new password twice so we can confirm the reset.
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
              Saving your new password.
            </div>
          </div>
        )}

        <Field
          id="password"
          label="Password"
          type="password"
          value={password}
          onChange={setPassword}
          placeholder="Enter a new password"
          required
          disabled={loading}
        />

        <Field
          id="confirmPassword"
          label="Confirm Your Password"
          type="password"
          value={confirmPassword}
          onChange={setConfirmPassword}
          placeholder="Re-enter the new password"
          required
          disabled={loading}
          error={
            error && 'message' in error && error.message === 'Passwords do not match'
              ? 'Passwords do not match'
              : undefined
          }
        />

        <div className="pt-2">
          <Button size="lg" className="w-full" type="submit" disabled={loading}>
            <span className="flex items-center justify-center gap-2">
              {loading ? (
                <>
                  <LoaderCircleIcon aria-hidden="true" size={18} className="h-5 w-5 animate-spin" />
                  Saving password...
                </>
              ) : (
                <>
                  <ShieldIcon aria-hidden="true" size={20} />
                  Save new password
                </>
              )}
            </span>
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
