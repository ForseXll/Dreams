'use client';
import { LoaderCircleIcon, UserPlusIcon } from 'lucide-react';
import { Button } from './ui/button';
import { Field } from './ui/field';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import ErrorMessage from './ErrorMessage';
import { cardVariants, typographyClasses, cn } from '../lib/ui';
import { useAppState } from '../lib/appState';

export default function SignUp() {
  const app = useAppState();
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    try {
      setError(null);
      setLoading(true);
      await app.register({ email, name, password });
      setName('');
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
          <h2 className={cn(typographyClasses.h2)}>Create an account</h2>
          <p className={cn(typographyClasses.body, typographyClasses.muted)}>
            Join us today! Fill in your details below to get started.
          </p>
        </div>

        <ErrorMessage error={error || undefined} />

        {/* Loading Status */}

        {loading && (
          <div
            className={cn(
              cardVariants({ variant: 'default', size: 'sm' }),
              'border-l-4 border-l-[var(--color-success)] bg-[var(--color-success-light)]',
            )}
          >
            <div className="flex items-center gap-2 text-[var(--color-success)]">
              <LoaderCircleIcon aria-hidden="true" size={18} className="animate-spin h-4 w-4" />
              Creating your account...
            </div>
          </div>
        )}

        {/* Name Input */}
        <Field
          id="name"
          label="Full Name"
          value={name}
          onChange={setName}
          placeholder="John Doe"
          required
          disabled={loading}
        />

        {/* Email Input */}
        <Field
          id="signup-email"
          label="Email"
          type="email"
          value={email}
          onChange={setEmail}
          placeholder="you@example.com"
          required
          disabled={loading}
          helper="We'll never share your email with anyone"
        />

        {/* Password Input */}
        <Field
          id="signup-password"
          label="Password"
          type="password"
          value={password}
          onChange={setPassword}
          placeholder="Create a strong password"
          required
          disabled={loading}
          helper="Must be at least 8 characters"
        />

        {/* Submit Button */}
        <div className="pt-2">
          <Button size="lg" className="w-full" type="submit" disabled={loading}>
            <span className="flex items-center justify-center gap-2">
              {loading ? (
                <>
                  <LoaderCircleIcon aria-hidden="true" size={18} className="animate-spin h-5 w-5" />
                  Creating account...
                </>
              ) : (
                <>
                  <UserPlusIcon aria-hidden="true" size={20} />
                  Create account
                </>
              )}
            </span>
          </Button>
        </div>

        {/* Footer Link */}
        <p className={cn(typographyClasses.small, typographyClasses.muted, 'text-center')}>
          Already have an account?{' '}
          <a href="/signup" className="text-[var(--color-accent)] hover:underline font-medium">
            Sign in
          </a>
        </p>
      </fieldset>
    </form>
  );
}
