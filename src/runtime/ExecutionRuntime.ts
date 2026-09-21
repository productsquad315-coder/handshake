import { GovernorService } from '@/services/GovernorService';
import { ExecutionAdapter } from './ExecutionTypes';
import { RuntimeRepository } from './RuntimeRepository';

export class ExecutionRuntime {
  constructor(
    private governor: GovernorService,
    private adapter: ExecutionAdapter,
    private repo: RuntimeRepository
  ) {}

  /**
   * Evaluates the action through the Safety Governor.
   * If allowed, executes the action safely through the bounded adapter.
   */
  async processAction(actionId: string): Promise<void> {
    const action = await this.repo.getAction(actionId);
    
    if (!action) {
      console.warn(`[Runtime] Action ${actionId} not found.`);
      return;
    }

    if (action.status === 'Completed' || action.status === 'Executing' || action.status === 'Cancelled') {
      console.warn(`[Runtime] Action ${actionId} cannot be executed (Status: ${action.status}).`);
      return;
    }

    try {
      // 1. Mandatory Governor Permission Check
      const rejectionReason = await this.governor.evaluateAction(action);
      
      if (rejectionReason) {
        // Governor blocked execution
        await this.repo.updateActionStatus(actionId, 'Blocked', rejectionReason);
        console.warn(`[Runtime] Governor BLOCKED action ${actionId}: ${rejectionReason}`);
        return;
      }

      // 2. Governor Approved -> Handoff to Adapter
      await this.repo.updateActionStatus(actionId, 'Executing');
      console.log(`[Runtime] Governor ALLOWED action ${actionId}. Handing off to adapter...`);

      const result = await this.adapter.execute(action);

      // 3. Process Execution Result
      if (result.status === 'success') {
        await this.repo.updateActionStatus(actionId, 'Completed');
        await this.repo.recordSentEvent(action);
        console.log(`[Runtime] Action ${actionId} executed successfully.`);
      } else {
        await this.repo.updateActionStatus(actionId, 'Failed', result.error || 'Execution failed silently.');
        console.error(`[Runtime] Action ${actionId} execution failed: ${result.error}`);
      }

    } catch (error) {
      // 4. Fail-Closed on any unexpected runtime error
      console.error(`[Runtime] Unexpected failure during execution of ${actionId}:`, error);
      await this.repo.updateActionStatus(actionId, 'Failed', 'Unexpected runtime error — Fail-Closed.');
    }
  }
}
