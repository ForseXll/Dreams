import * as React from 'react';
import { cn, inputVariants } from '../../lib/ui';

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.ComponentPropsWithoutRef<'textarea'>
>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      data-slot="textarea"
      className={cn(inputVariants(), 'h-auto min-h-28', className)}
      {...props}
    />
  );
});
