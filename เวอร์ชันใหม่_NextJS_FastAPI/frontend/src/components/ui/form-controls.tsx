import * as React from 'react';
import { cn } from '../../lib/utils';

const controlClassName =
  'w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-600 transition-colors focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 disabled:cursor-not-allowed disabled:opacity-50';

type InputProps = React.ComponentProps<'input'> & {
  density?: 'default' | 'compact';
};

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, density = 'default', ...props }, ref) => (
    <input
      ref={ref}
      className={cn(controlClassName, density === 'compact' ? 'min-h-0' : 'min-h-10', className)}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.ComponentProps<'textarea'>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(controlClassName, 'min-h-10 resize-y', className)}
      {...props}
    />
  )
);
Textarea.displayName = 'Textarea';

export function FieldLabel({
  className,
  ...props
}: React.ComponentProps<'label'>) {
  return (
    <label
      className={cn('mb-1 block text-xs font-bold text-stone-700', className)}
      {...props}
    />
  );
}
