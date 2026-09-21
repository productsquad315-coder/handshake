import { cn } from '@/lib/utils';

interface ScoreIndicatorProps {
  score: number;
  className?: string;
}

export function ScoreIndicator({ score, className }: ScoreIndicatorProps) {
  let statusClass = 'text-content-muted';
  
  if (score >= 90) statusClass = 'text-semantic-success';
  else if (score >= 70) statusClass = 'text-content'; // Neutral / standard
  else if (score >= 50) statusClass = 'text-semantic-warning';
  
  return (
    <div className={cn('font-mono text-small font-medium', statusClass, className)}>
      {score}
    </div>
  );
}
