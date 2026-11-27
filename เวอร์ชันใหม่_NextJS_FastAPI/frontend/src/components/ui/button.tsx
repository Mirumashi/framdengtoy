import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl font-bold transition-all duration-150 ease-out active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2',
  {
    variants: {
      variant: {
        default: 'bg-emerald-800 text-white shadow-xs hover:bg-emerald-900',
        secondary: 'border border-stone-200 bg-stone-100 text-stone-900 hover:bg-stone-200/80',
        outline: 'border border-stone-300 bg-white text-stone-800 shadow-2xs hover:bg-stone-50',
        ghost: 'text-stone-700 hover:bg-stone-100 hover:text-stone-900',
        destructive: 'bg-rose-600 text-white shadow-xs hover:bg-rose-700',
        amber: 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100',
      },
      size: {
        default: 'min-h-[40px] px-4 py-2 text-xs',
        sm: 'min-h-[34px] px-3 py-1.5 text-[11px]',
        lg: 'min-h-[44px] px-5 py-2.5 text-sm',
        icon: 'h-9 w-9 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
