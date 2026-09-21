import React from 'react';
import { cn } from '@/lib/utils';

export interface CheckboxProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, label, ...props }, ref) => {
    return (
      <label className="flex items-start gap-3 cursor-pointer group">
        <div className="relative flex items-center mt-0.5">
          <input
            type="checkbox"
            className="peer appearance-none w-4 h-4 rounded border border-border bg-surface checked:bg-content checked:border-content focus:outline-none focus:ring-2 focus:ring-content/20 transition-all cursor-pointer"
            ref={ref}
            {...props}
          />
          <svg
            className="absolute inset-0 w-4 h-4 text-surface pointer-events-none opacity-0 peer-checked:opacity-100 transition-opacity"
            viewBox="0 0 16 16"
            fill="none"
          >
            <path d="M4 8L7 11L12 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <span className={cn("text-small text-content group-hover:text-content font-medium transition-colors select-none", className)}>
          {label}
        </span>
      </label>
    );
  }
);
Checkbox.displayName = 'Checkbox';
