'use client';
import { LoaderCircleIcon, LogInIcon } from 'lucide-react';
import { Button } from './ui/button';
import { Field } from './ui/field';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import ErrorMessage from './ErrorMessage';
import { cardVariants, typographyClasses, cn } from '../lib/ui';
import { useAppState } from '../lib/appState';

export default function SignIn() {
  const app = useAppState();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    try {
      setError(null);
      setLoading(true);
      await app.login({ email, password });
      setEmail('');
      setPassword('');
      router.push('/');
      router.refresh();
    } catch (nextError) {
      setError(nextError as Error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      className={cn(cardVariants({ variant: 'default' }), 'max-w-md mx-auto p-8')}
      onSubmit={handleSubmit}
    >
      <fieldset className="space-y-6" disabled={loading} aria-busy={loading}>
        {/* Header */}
        <div className="space-y-2 text-center">
          <h2 className={cn(typographyClasses.h2)}>Sign in</h2>
          <p className={cn(typographyClasses.body, typographyClasses.muted)}>
            Welcome back! Please sign in to continue.
          </p>
        </div>

        <ErrorMessage error={error || undefined} />

        {/* Loading Status */}

        {loading && (
          <div
            className={cn(
              cardVariants({ variant: 'default', size: 'sm' }),
              'border-l-4 border-l-[var(--color-info)] bg-[var(--color-info-light)]',
            )}
          >
            <div className="flex items-center gap-2 text-[var(--color-info)]">
              <LoaderCircleIcon aria-hidden="true" size={18} className="animate-spin h-4 w-4" />
              Signing you in...
            </div>
          </div>
        )}

        {/* Email Input */}
        <Field
          id="email"
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          placeholder="you@example.com"
          required
          disabled={loading}
        />

        {/* Password Input */}
        <Field
          id="password"
          label="Password"
          type="password"
          value={password}
          onChange={setPassword}
          placeholder="Enter your password"
          required
          disabled={loading}
        />

        {/* Submit Button */}
        <div className="pt-2">
          <Button size="lg" className="w-full" type="submit" disabled={loading}>
            <span className="flex items-center justify-center gap-2">
              {loading ? (
                <>
                  <LoaderCircleIcon aria-hidden="true" size={18} className="animate-spin h-5 w-5" />
                  Signing in...
                </>
              ) : (
                <>
                  <LogInIcon aria-hidden="true" size={20} />
                  Sign in
                </>
              )}
            </span>
          </Button>
        </div>

        {/* Footer Link */}
        <p className={cn(typographyClasses.small, typographyClasses.muted, 'text-center')}>
          Don&apos;t have an account?{' '}
          <a href="/signup" className="text-[var(--color-accent)] hover:underline font-medium">
            Create one
          </a>
        </p>
      </fieldset>
    </form>
  );
}
