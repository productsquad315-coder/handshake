
interface PageHeaderProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}

export function PageHeader({ title, description, action, children }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 pb-8 mb-8 border-b border-border">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-page-title text-content mb-1">{title}</h1>
          {description && <p className="text-body text-content-muted">{description}</p>}
        </div>
        {action && <div>{action}</div>}
      </div>
      {children && <div>{children}</div>}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center border border-dashed border-border rounded-xl bg-surface-secondary/30">
      <h3 className="text-section text-content mb-2">{title}</h3>
      <p className="text-body text-content-muted max-w-md mb-6">{description}</p>
      {action && <div>{action}</div>}
    </div>
  );
}
