import React from 'react';
import { cn } from '@/lib/utils';

export interface RadioProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export const Radio = React.forwardRef<HTMLInputElement, RadioProps>(
  ({ className, label, ...props }, ref) => {
    return (
      <label className="flex items-center gap-3 cursor-pointer group">
        <div className="relative flex items-center">
          <input
            type="radio"
            className="peer appearance-none w-4 h-4 rounded-full border border-border bg-surface checked:border-content focus:outline-none focus:ring-2 focus:ring-content/20 transition-all cursor-pointer"
            ref={ref}
            {...props}
          />
          <div className="absolute inset-0 m-auto w-2 h-2 rounded-full bg-content pointer-events-none opacity-0 peer-checked:opacity-100 transition-opacity" />
        </div>
        <span className={cn("text-small text-content group-hover:text-content font-medium transition-colors select-none", className)}>
          {label}
        </span>
      </label>
    );
  }
);
Radio.displayName = 'Radio';
