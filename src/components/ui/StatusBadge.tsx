import { cn } from '@/lib/utils';

export type StatusType = 
  | 'success' // Healthy, Qualified, Approved, Accepted, Booked
  | 'warning' // Needs Review, Pending
  | 'danger' // Rejected, Suppressed, Blocked
  | 'info' // Running, In Conversation
  | 'neutral'; // Paused, Draft

interface StatusBadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  status: StatusType;
  label: string;
}

export function StatusBadge({ status, label, className, ...props }: StatusBadgeProps) {
  return (
    <div className={cn('inline-flex items-center gap-2 text-metadata font-medium', className)} {...props}>
      <span
        className={cn('w-2 h-2 rounded-full', {
          'bg-semantic-success': status === 'success',
          'bg-semantic-warning': status === 'warning',
          'bg-semantic-danger': status === 'danger',
          'bg-semantic-info': status === 'info',
          'bg-content-muted': status === 'neutral',
        })}
      />
      <span className="text-content">{label}</span>
    </div>
  );
}
