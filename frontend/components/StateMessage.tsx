'use client';
import {
  CircleAlertIcon,
  CircleCheckIcon,
  InfoIcon,
  LoaderCircleIcon,
  PackageOpenIcon,
} from 'lucide-react';

import { cn, typographyClasses, cardVariants } from '../lib/ui';

interface StateMessageProps {
  description?: string;
  title: string;
  tone?: 'default' | 'danger' | 'muted' | 'success' | 'info';
}

const toneToIcon: Record<NonNullable<StateMessageProps['tone']>, React.ReactNode> = {
  default: <CircleAlertIcon aria-hidden="true" size={24} />,
  danger: <InfoIcon aria-hidden="true" size={24} />,
  muted: <LoaderCircleIcon aria-hidden="true" size={24} className="animate-spin" />,
  success: <CircleCheckIcon aria-hidden="true" size={24} />,
  info: <PackageOpenIcon aria-hidden="true" size={24} />,
};

const toneToTitleColor: Record<NonNullable<StateMessageProps['tone']>, string> = {
  default: 'text-[var(--color-text)]',
  danger: 'text-[var(--color-danger)]',
  muted: 'text-[var(--color-text-muted)]',
  success: 'text-[var(--color-success)]',
  info: 'text-[var(--color-info)]',
};

export default function StateMessage({ description, title, tone = 'default' }: StateMessageProps) {
  return (
    <div className={cn(cardVariants({ variant: 'default', size: 'lg' }), 'px-6 py-8')}>
      <div className="flex items-start gap-4">
        {toneToIcon[tone] && (
          <span className={cn('mt-0.5 shrink-0', toneToTitleColor[tone])}>{toneToIcon[tone]}</span>
        )}
        <div className="space-y-2">
          <h2 className={cn('m-0', typographyClasses.h3, toneToTitleColor[tone])}>{title}</h2>
          {description ? (
            <p className={cn('m-0 max-w-[48rem]', typographyClasses.body, typographyClasses.muted)}>
              {description}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
