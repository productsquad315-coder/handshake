import React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'tertiary' | 'destructive';
  size?: 'sm' | 'md' | 'lg' | 'icon';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center rounded-md font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-border-strong disabled:opacity-50 disabled:pointer-events-none',
          {
            'bg-content text-surface hover:bg-content/90': variant === 'primary',
            'bg-surface border border-border text-content hover:bg-surface-hover': variant === 'secondary',
            'bg-transparent text-content-muted hover:text-content hover:bg-surface-hover': variant === 'tertiary',
            'bg-semantic-danger text-surface hover:bg-semantic-danger/90': variant === 'destructive',
            'h-8 px-3 text-small': size === 'sm',
            'h-10 px-4 py-2 text-small': size === 'md',
            'h-12 px-6 text-body': size === 'lg',
            'h-10 w-10': size === 'icon',
          },
          className
        )}
        {...props}
      />
    );
  }
);

Button.displayName = 'Button';
