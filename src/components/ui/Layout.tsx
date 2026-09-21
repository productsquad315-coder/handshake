import { cn } from '@/lib/utils';

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('bg-surface rounded-xl border border-border shadow-sm', className)}
      {...props}
    />
  );
}

export function Section({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <section className={cn('py-8 border-t border-border first:border-t-0', className)} {...props}>
      {children}
    </section>
  );
}
