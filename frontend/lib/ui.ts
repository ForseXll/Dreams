import { cva } from 'class-variance-authority';
import { cn } from './utils';

// Re-export cn for convenience
export { cn };

export const cardVariants = cva(
  'rounded-lg border bg-[var(--color-surface-elevated)] overflow-hidden transition-colors',
  {
    variants: {
      variant: {
        default: 'border-[var(--color-border)]',
        elevated: 'border-[var(--color-border-strong)] shadow-md',
        ghost: 'border-transparent bg-transparent hover:bg-[var(--color-surface-alt)]',
        interactive: 'border-[var(--color-border)] cursor-pointer',
      },
      size: {
        sm: 'p-4',
        md: 'p-6',
        lg: 'p-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  },
);

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary:
          'bg-[var(--color-primary)] text-[var(--color-primary-foreground)] hover:bg-[var(--color-primary-light)]',
        secondary:
          'bg-[var(--color-surface-alt)] text-[var(--color-text)] border border-[var(--color-border)] hover:bg-[var(--color-surface)] hover:border-[var(--color-border-strong)]',
        accent:
          'bg-[var(--color-accent)] text-[var(--color-accent-foreground)] hover:bg-[var(--color-accent-light)]',
        ghost: 'bg-transparent text-[var(--color-text)] hover:bg-[var(--color-surface-alt)]',
        destructive:
          'bg-[var(--color-danger)] text-[var(--color-danger-foreground)] hover:bg-danger/90',
        outline:
          'bg-transparent border border-[var(--color-border)] text-[var(--color-text)] hover:bg-[var(--color-surface-alt)] hover:border-[var(--color-accent)]',
      },
      size: {
        sm: 'h-8 px-3 text-sm',
        md: 'h-10 px-4 text-sm',
        lg: 'h-12 px-6 text-base',
        xl: 'h-14 px-8 text-lg',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export const inputVariants = cva(
  'flex w-full rounded-lg border bg-[var(--color-surface-elevated)] px-3 py-2 text-base md:text-sm transition-colors placeholder:text-[var(--color-text-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'border-[var(--color-border-strong)] focus:border-[var(--color-accent)]',
        error:
          'border-[var(--color-danger)] focus:border-[var(--color-danger)] focus:ring-[var(--color-danger)]',
        success: 'border-[var(--color-success)] focus:border-[var(--color-success)]',
      },
      size: {
        sm: 'h-8',
        md: 'h-10',
        lg: 'h-12 text-base',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  },
);

export const badgeVariants = cva(
  'inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default:
          'bg-[var(--color-surface-alt)] text-[var(--color-text)] border border-[var(--color-border)]',
        primary: 'bg-[var(--color-primary)] text-[var(--color-primary-foreground)]',
        accent: 'bg-[var(--color-accent)] text-[var(--color-accent-foreground)]',
        success: 'bg-[var(--color-success)] text-[var(--color-success-foreground)]',
        warning: 'bg-[var(--color-warning)] text-[var(--color-warning-foreground)]',
        danger: 'bg-[var(--color-danger)] text-[var(--color-danger-foreground)]',
        info: 'bg-[var(--color-info)] text-[var(--color-info-foreground)]',
        outline: 'border border-[var(--color-border)] text-[var(--color-text)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export const containerClass = 'mx-auto w-full max-w-[1200px] px-4 sm:px-6';

export const pageClass = 'min-h-screen bg-[var(--color-surface)] text-[var(--color-text)]';


export const headerClass = 'border-b bg-background sticky top-0 z-30';

export const typographyClasses = {
  h1: 'text-2xl sm:text-[1.75rem] font-semibold leading-tight tracking-tight',
  h2: 'text-xl font-semibold leading-tight tracking-tight',
  h3: 'text-lg font-semibold leading-snug',
  h4: 'text-base font-medium',
  body: 'text-[0.9375rem] leading-relaxed',
  small: 'text-sm leading-relaxed',
  muted: 'text-muted-foreground',
  subtle: 'text-text-subtle',
};


export const statusVariants = cva('rounded-lg border p-6 transition-colors', {
  variants: {
    variant: {
      default: 'border-[var(--color-border)] bg-[var(--color-surface-elevated)]',
      success: 'border-[var(--color-success)] bg-[var(--color-success-light)]',
      warning: 'border-[var(--color-warning)] bg-[var(--color-warning-light)]',
      error: 'border-[var(--color-danger)] bg-[var(--color-danger-light)]',
      info: 'border-[var(--color-info)] bg-[var(--color-info-light)]',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
});
