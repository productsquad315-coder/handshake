import { useState, useEffect } from 'react';
import { governorService } from '@/services';
import { AccountHealth as HealthModel, ScheduledAction } from '@/data/mock';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Layout';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface TestResult {
  actionName: string;
  decision: 'ALLOWED' | 'BLOCKED';
  reason?: string;
  timestamp: string;
  stateDesc: string;
}

export function AccountHealth() {
  const [health, setHealth] = useState<HealthModel | null>(null);
  const [loading, setLoading] = useState(true);
  const [testResult, setTestResult] = useState<TestResult | null>(null);

  const loadData = async () => {
    setLoading(true);
    const data = await governorService.getHealth();
    setHealth(data);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleTrip = async () => {
    await governorService.tripCircuitBreaker('Manual override triggered by user');
    await loadData();
  };

  const handleReset = async () => {
    await governorService.resetCircuitBreaker();
    await loadData();
  };

  const updateLimit = async (limit: number) => {
    if (health) {
      await governorService.updateLimits(limit, health.metrics.messagesDailyLimit);
      await loadData();
    }
  };

  const createMockAction = (): ScheduledAction => ({
    id: 'test-action',
    messageId: 'msg-1',
    prospectId: 'p-1',
    type: 'LinkedIn_Invite',
    status: 'Pending',
    scheduledFor: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  const handleTestExecution = async () => {
    const mockAction = createMockAction();
    const rejectionReason = await governorService.evaluateAction(mockAction);
    const currentHealth = await governorService.getHealth();
    
    setTestResult({
      actionName: 'Test Governed Invite',
      decision: rejectionReason ? 'BLOCKED' : 'ALLOWED',
      reason: rejectionReason || undefined,
      timestamp: new Date().toLocaleTimeString(),
      stateDesc: `${currentHealth.metrics.invitesSentToday}/${currentHealth.metrics.invitesDailyLimit} invites used. Circuit breaker: ${currentHealth.circuitBreaker.isTripped ? 'Tripped' : 'Healthy'}`,
    });
    
    await loadData();
  };

  const handleTestLimit = async () => {
    // Force reset and set limit to 2 for a clean test
    await governorService.resetCircuitBreaker();
    await governorService.updateLimits(2, health?.metrics.messagesDailyLimit || 50);
    
    // Reset invites counter manually (in real app, wouldn't reset today's counter, but for test we will directly update the repo or just simulate 3 calls)
    // Wait, I can't easily reset today's sent count without exposing a method on governorService, but I can just do it by hitting it 3 times assuming it starts at 0, or I can just update the health object and save it.
    let currentHealth = await governorService.getHealth();
    currentHealth.metrics.invitesSentToday = 0;
    await governorService['repo'].saveHealth(currentHealth); // Direct access for dev test setup
    
    const action1 = createMockAction();
    await governorService.evaluateAction(action1); // Should be allowed (1/2)
    
    const action2 = createMockAction();
    await governorService.evaluateAction(action2); // Should be allowed (2/2)
    
    const action3 = createMockAction();
    const rejection = await governorService.evaluateAction(action3); // Should be blocked (3/2)
    
    currentHealth = await governorService.getHealth();
    
    setTestResult({
      actionName: 'Test Limit (3 attempts on budget of 2)',
      decision: rejection ? 'BLOCKED' : 'ALLOWED',
      reason: rejection || 'Expected to be blocked',
      timestamp: new Date().toLocaleTimeString(),
      stateDesc: `${currentHealth.metrics.invitesSentToday}/${currentHealth.metrics.invitesDailyLimit} invites used.`,
    });
    
    await loadData();
  };

  const handleTestCircuitBreaker = async () => {
    await governorService.tripCircuitBreaker('Simulated Circuit Breaker for Dev Test');
    
    const mockAction = createMockAction();
    const rejectionReason = await governorService.evaluateAction(mockAction);
    const currentHealth = await governorService.getHealth();
    
    setTestResult({
      actionName: 'Test Execution (while tripped)',
      decision: rejectionReason ? 'BLOCKED' : 'ALLOWED',
      reason: rejectionReason || undefined,
      timestamp: new Date().toLocaleTimeString(),
      stateDesc: `Circuit breaker: ${currentHealth.circuitBreaker.isTripped ? 'Tripped' : 'Healthy'}`,
    });
    
    await loadData();
  };

  const handleResetTestState = async () => {
    await governorService.resetCircuitBreaker();
    await governorService.updateLimits(25, 50);
    const currentHealth = await governorService.getHealth();
    currentHealth.metrics.invitesSentToday = 0;
    currentHealth.metrics.messagesSentToday = 0;
    await governorService['repo'].saveHealth(currentHealth);
    
    setTestResult(null);
    await loadData();
  };

  if (loading && !health) {
    return <div className="p-8 text-content-muted">Loading Governor state...</div>;
  }

  if (!health) return null;

  const invitePercent = Math.min(100, (health.metrics.invitesSentToday / health.metrics.invitesDailyLimit) * 100);
  const messagePercent = Math.min(100, (health.metrics.messagesSentToday / health.metrics.messagesDailyLimit) * 100);

  return (
    <div className="max-w-4xl h-full flex flex-col gap-6">
      <PageHeader 
        title="Safety Governor" 
        description="The final permission layer enforcing strict execution budgets and account safety."
      />

      {health.circuitBreaker.isTripped && (
        <Card className="p-6 bg-semantic-danger/10 border-semantic-danger/30 flex justify-between items-center animate-in fade-in">
          <div>
            <h3 className="text-section font-bold text-semantic-danger flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-semantic-danger animate-pulse" />
              CIRCUIT BREAKER TRIPPED
            </h3>
            <p className="text-body text-content mt-1">
              All outbound execution has been halted. Reason: {health.circuitBreaker.reason}
            </p>
          </div>
          <Button variant="primary" onClick={handleReset} className="bg-semantic-danger hover:bg-semantic-danger/90 border-transparent text-white">
            Reset Governor
          </Button>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-6 flex flex-col gap-4">
          <div className="flex justify-between items-start">
            <h3 className="text-section font-medium text-content">System Status</h3>
            <StatusBadge 
              status={health.status === 'Healthy' ? 'success' : health.status === 'Warning' ? 'warning' : 'danger'} 
              label={health.status} 
            />
          </div>
          
          <div className="mt-4 flex flex-col gap-3">
            <div className="flex justify-between items-center">
              <span className="text-small text-content-muted">Circuit Breaker</span>
              <span className={`text-small font-medium ${health.circuitBreaker.isTripped ? 'text-semantic-danger' : 'text-semantic-success'}`}>
                {health.circuitBreaker.isTripped ? 'LOCKED' : 'OPERATIONAL'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-small text-content-muted">Last Checked</span>
              <span className="text-small text-content">{new Date(health.lastChecked).toLocaleTimeString()}</span>
            </div>
            
            <div className="pt-4 mt-2 border-t border-border flex justify-end">
              {!health.circuitBreaker.isTripped && (
                <Button variant="secondary" className="border-semantic-danger/30 text-semantic-danger" onClick={handleTrip}>
                  Test Halt Execution
                </Button>
              )}
            </div>
          </div>
        </Card>

        <Card className="p-6 flex flex-col gap-4">
          <h3 className="text-section font-medium text-content">Daily Execution Budgets</h3>
          
          <div className="flex flex-col gap-6 mt-4">
            <div>
              <div className="flex justify-between items-end mb-2">
                <span className="text-small font-medium text-content">LinkedIn Invites</span>
                <span className="text-metadata text-content-muted">
                  {health.metrics.invitesSentToday} / {health.metrics.invitesDailyLimit}
                </span>
              </div>
              <div className="w-full bg-surface-secondary rounded-full h-2 overflow-hidden">
                <div 
                  className={`h-full transition-all duration-500 ${invitePercent >= 100 ? 'bg-semantic-danger' : 'bg-semantic-info'}`} 
                  style={{ width: `${invitePercent}%` }} 
                />
              </div>
              <div className="mt-3 flex gap-2">
                <Button variant="tertiary" size="sm" onClick={() => updateLimit(2)}>Test Limit (2)</Button>
                <Button variant="tertiary" size="sm" onClick={() => updateLimit(25)}>Reset Limit (25)</Button>
              </div>
            </div>

            <div>
              <div className="flex justify-between items-end mb-2">
                <span className="text-small font-medium text-content">LinkedIn Messages</span>
                <span className="text-metadata text-content-muted">
                  {health.metrics.messagesSentToday} / {health.metrics.messagesDailyLimit}
                </span>
              </div>
              <div className="w-full bg-surface-secondary rounded-full h-2 overflow-hidden">
                <div 
                  className={`h-full transition-all duration-500 ${messagePercent >= 100 ? 'bg-semantic-danger' : 'bg-semantic-info'}`} 
                  style={{ width: `${messagePercent}%` }} 
                />
              </div>
            </div>
          </div>
        </Card>
      </div>

      <Card className="p-6">
         <h3 className="text-section font-medium text-content mb-4">Recent Signals</h3>
         {health.issues.length === 0 ? (
           <p className="text-small text-content-muted">No safety issues detected.</p>
         ) : (
           <ul className="flex flex-col gap-2">
             {health.issues.map((issue, idx) => (
               <li key={idx} className="text-small text-semantic-danger flex items-center gap-2">
                 <span className="w-1.5 h-1.5 rounded-full bg-semantic-danger" />
                 {issue}
               </li>
             ))}
           </ul>
         )}
      </Card>

      <div className="mt-8">
        <h2 className="text-section font-medium text-content mb-1">Safety Governor — Development Tests</h2>
        <p className="text-small text-content-muted mb-4 italic">
          Development simulation — no external platform action performed
        </p>

        <Card className="p-6 flex flex-col md:flex-row gap-6">
          <div className="flex-1 flex flex-col gap-3">
            <Button variant="secondary" onClick={handleTestExecution} className="justify-start">
              Test Execution
            </Button>
            <Button variant="secondary" onClick={handleTestLimit} className="justify-start">
              Test Limit (2)
            </Button>
            <Button variant="secondary" className="justify-start border-semantic-danger/30 text-semantic-danger" onClick={handleTestCircuitBreaker}>
              Test Circuit Breaker
            </Button>
            <Button variant="tertiary" onClick={handleResetTestState} className="justify-start mt-2">
              Reset Test State
            </Button>
          </div>

          <div className="flex-1">
            {testResult ? (
              <div className="bg-surface-secondary/50 rounded-md p-4 flex flex-col gap-2 border border-border">
                <div className="text-metadata text-content-muted mb-1">{testResult.timestamp}</div>
                <div className="flex justify-between items-center">
                  <span className="text-small font-medium text-content">{testResult.actionName}</span>
                  <StatusBadge 
                    status={testResult.decision === 'ALLOWED' ? 'success' : 'danger'} 
                    label={testResult.decision} 
                  />
                </div>
                {testResult.reason && (
                  <div className="text-small text-semantic-danger mt-1">
                    {testResult.reason}
                  </div>
                )}
                <div className="mt-2 pt-2 border-t border-border/50 text-metadata text-content-tertiary">
                  State: {testResult.stateDesc}
                </div>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center border border-dashed border-border rounded-md text-small text-content-muted p-4">
                Run a test to view Governor evaluation results here.
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
