import { ScheduledAction } from '@/data/mock';
import { ExecutionAdapter, ExecutionResult } from './ExecutionTypes';

export class MockExecutionAdapter implements ExecutionAdapter {
  async execute(_action: ScheduledAction): Promise<ExecutionResult> {
    return new Promise((resolve) => {
      // Simulate external network delay deterministically
      setTimeout(() => {
        resolve({
          status: 'success',
          timestamp: new Date().toISOString()
        });
      }, 1500); // 1.5 seconds mock delay
    });
  }
}
