import { ScheduledAction } from '@/data/mock';

export interface ExecutionResult {
  status: 'success' | 'failure';
  error?: string;
  timestamp: string;
}

export interface ExecutionAdapter {
  execute(action: ScheduledAction): Promise<ExecutionResult>;
}
