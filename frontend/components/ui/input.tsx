import * as React from 'react';
import { cn, inputVariants } from '../../lib/ui';

export const Input = React.forwardRef<HTMLInputElement, React.ComponentPropsWithoutRef<'input'>>(
  function Input({ className, ...props }, ref) {
    return (
      <input ref={ref} data-slot="input" className={cn(inputVariants(), className)} {...props} />
    );
  },
);
