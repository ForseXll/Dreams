'use client';
import { CircleAlertIcon } from 'lucide-react';

import { cn, statusVariants } from '../lib/ui';

type ErrorLike = {
  message?: string;
  networkError?: {
    result?: {
      errors?: Array<{ message: string }>;
    };
  };
};

function cleanMessage(message: string) {
  return message.replace('GraphQL error: ', '');
}

function ErrorIcon() {
  return <CircleAlertIcon aria-hidden="true" size={20} className="shrink-0" />;
}

function ErrorBlock({ message }: { message: string }) {
  return (
    <div
      className={cn(
        statusVariants({ variant: 'error' }),
        'flex items-start gap-3 rounded-lg border-l-4 border-l-[var(--color-danger)] p-4 my-4',
      )}
    >
      <span className="mt-0.5 text-[var(--color-danger)]">
        <ErrorIcon />
      </span>
      <div>
        <p className="m-0 font-semibold text-[var(--color-danger)]" data-test="request-error">
          There was a problem.
        </p>
        <p className="m-0 mt-1 text-[var(--color-danger)] opacity-80">{cleanMessage(message)}</p>
      </div>
    </div>
  );
}

export default function ErrorMessage({ error }: { error?: ErrorLike }) {
  if (!error || !error.message) {
    return null;
  }

  const networkErrors = error.networkError?.result?.errors;

  if (networkErrors && networkErrors.length) {
    return networkErrors.map((networkError, index) => (
      <ErrorBlock key={index} message={networkError.message} />
    ));
  }

  return <ErrorBlock message={error.message} />;
}
