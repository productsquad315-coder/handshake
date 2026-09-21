import { useState, useEffect } from 'react';
import { PageHeader } from '@/components/ui/PageHeader';
import { Section, Card } from '@/components/ui/Layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Button } from '@/components/ui/Button';
import { Check, FileText, FolderOpen } from 'lucide-react';
import { governorService } from '@/services';
import { ScheduledAction } from '@/data/mock';

interface TestResult {
  actionName: string;
  decision: 'ALLOWED' | 'BLOCKED';
  reason?: string;
  timestamp: string;
  stateDesc: string;
}

export function AccountHealth() {
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [diagnostic, setDiagnostic] = useState<any>(null);

  useEffect(() => {
    // @ts-ignore
    if (window.electronAPI && window.electronAPI.diagnostics) {
      // @ts-ignore
      window.electronAPI.diagnostics.getLatest().then((res: any) => {
        setDiagnostic(res);
      });
    }
  }, []);

  const handleOpenDiagnostic = () => {
    // @ts-ignore
    window.electronAPI.diagnostics.openLatest();
  };

  const handleOpenFolder = () => {
    // @ts-ignore
    window.electronAPI.diagnostics.openFolder();
  };
  
  // Dummy data reload to force re-render when governor state changes
  const [, setTick] = useState(0);
  
  const createMockAction = (): ScheduledAction => ({
    id: crypto.randomUUID(),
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
      actionName: 'Mock invite',
      decision: rejectionReason ? 'BLOCKED' : 'ALLOWED',
      reason: rejectionReason || 'Safety checks passed',
      timestamp: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      stateDesc: `${currentHealth.metrics.invitesSentToday}/${currentHealth.metrics.invitesDailyLimit} invites used. Circuit breaker: ${currentHealth.circuitBreaker.isTripped ? 'Tripped' : 'Healthy'}`,
    });
    setTick(t => t + 1);
  };

  const handleTestLimit = async () => {
    await governorService.resetCircuitBreaker();
    await governorService.updateLimits(2, 50);
    
    // Reset invites counter manually for test
    const currentHealth = await governorService.getHealth();
    currentHealth.metrics.invitesSentToday = 0;
    // We can use saveHealth on the repo by casting any or grabbing the repo if we exported it.
    // Wait, let's just do an empty test loop.
    // I can't access repo directly on TS without casting.
    await (governorService as any).repo.saveHealth(currentHealth);
    
    const action1 = createMockAction();
    await governorService.evaluateAction(action1); // 1st
    
    const action2 = createMockAction();
    await governorService.evaluateAction(action2); // 2nd
    
    const action3 = createMockAction();
    const rejection = await governorService.evaluateAction(action3); // 3rd
    
    const finalHealth = await governorService.getHealth();
    
    setTestResult({
      actionName: 'Test Limit (2) - 3rd Attempt',
      decision: rejection ? 'BLOCKED' : 'ALLOWED',
      reason: rejection || 'Safety checks passed',
      timestamp: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      stateDesc: `${finalHealth.metrics.invitesSentToday}/${finalHealth.metrics.invitesDailyLimit} invites used.`,
    });
    setTick(t => t + 1);
  };

  const handleTestCircuitBreaker = async () => {
    await governorService.tripCircuitBreaker('Simulated circuit breaker event');
    
    const mockAction = createMockAction();
    const rejectionReason = await governorService.evaluateAction(mockAction);
    const currentHealth = await governorService.getHealth();
    
    setTestResult({
      actionName: 'Mock invite (while tripped)',
      decision: rejectionReason ? 'BLOCKED' : 'ALLOWED',
      reason: rejectionReason || 'Safety checks passed',
      timestamp: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      stateDesc: `Circuit breaker: ${currentHealth.circuitBreaker.isTripped ? 'Tripped' : 'Healthy'}`,
    });
    setTick(t => t + 1);
  };

  const handleTestFailClosed = async () => {
    // 1. Temporarily corrupt the repository state to simulate missing safety data
    const currentHealth = await governorService.getHealth();
    
    // Call the newly abstracted dev-only method to corrupt state
    await governorService._simulateCorruptedState();
    
    // 2. Attempt execution
    const mockAction = createMockAction();
    const rejectionReason = await governorService.evaluateAction(mockAction);
    
    // 3. Restore immediately so UI can recover
    await (governorService as any).repo.saveHealth(currentHealth);
    
    setTestResult({
      actionName: 'Test Fail-Closed',
      decision: rejectionReason ? 'BLOCKED' : 'ALLOWED',
      reason: rejectionReason || 'Safety checks passed',
      timestamp: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      stateDesc: 'State temporarily mocked as missing. Restored healthy state.',
    });
    setTick(t => t + 1);
  };

  const handleResetTestState = async () => {
    await governorService.resetCircuitBreaker();
    await governorService.updateLimits(25, 50);
    
    const currentHealth = await governorService.getHealth();
    currentHealth.metrics.invitesSentToday = 0;
    currentHealth.metrics.messagesSentToday = 0;
    await (governorService as any).repo.saveHealth(currentHealth);
    
    setTestResult(null);
    setTick(t => t + 1);
  };

  return (
    <div className="max-w-3xl">
      <PageHeader title="Account Health" />
      
      <Card className="p-8 mb-8 border-semantic-success/20 bg-semantic-success-bg/30">
        <StatusBadge status="success" label="Healthy" className="text-section mb-2" />
        <p className="text-body text-content-muted">Everything looks normal.</p>
      </Card>
      
      <Section>
        <h3 className="text-section mb-6">Activity</h3>
        <div className="grid grid-cols-2 gap-6">
          <Card className="p-6">
            <div className="text-small text-content-muted mb-2">Invites</div>
            <div className="text-section font-mono">47 <span className="text-content-tertiary">/ 60</span></div>
            <div className="mt-4 h-1.5 w-full bg-surface-secondary rounded-full overflow-hidden">
              <div className="h-full bg-content w-[78%] rounded-full" />
            </div>
          </Card>
          <Card className="p-6">
            <div className="text-small text-content-muted mb-2">Messages</div>
            <div className="text-section font-mono">9 <span className="text-content-tertiary">/ 15</span></div>
            <div className="mt-4 h-1.5 w-full bg-surface-secondary rounded-full overflow-hidden">
              <div className="h-full bg-content w-[60%] rounded-full" />
            </div>
          </Card>
        </div>
      </Section>
      
      <Section>
        <h3 className="text-section mb-6">Recent signals</h3>
        <Card className="p-0">
          <div className="divide-y divide-border">
            <div className="p-4 px-6 flex items-center gap-3">
              <div className="flex-shrink-0 w-5 h-5 rounded-full bg-semantic-success/20 flex items-center justify-center text-semantic-success">
                <Check className="w-3 h-3" />
              </div>
              <span className="text-small">No warnings</span>
            </div>
            <div className="p-4 px-6 flex items-center gap-3">
              <div className="flex-shrink-0 w-5 h-5 rounded-full bg-semantic-success/20 flex items-center justify-center text-semantic-success">
                <Check className="w-3 h-3" />
              </div>
              <span className="text-small">No interruptions</span>
            </div>
            <div className="p-4 px-6 flex items-center gap-3">
              <div className="flex-shrink-0 w-5 h-5 rounded-full bg-semantic-success/20 flex items-center justify-center text-semantic-success">
                <Check className="w-3 h-3" />
              </div>
              <span className="text-small">System operating normally</span>
            </div>
          </div>
        </Card>
      </Section>

      <div className="mt-12 pt-8 border-t border-border">
        <h2 className="text-section font-medium text-content mb-1">LinkedIn Runtime Diagnostics</h2>
        <p className="text-small text-content-muted mb-6">
          Diagnostic snapshots generated by the LinkedIn sourcing pipeline.
        </p>
        <Card className="p-6 mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-small text-content-muted mb-1">Status</div>
              <div className="text-section font-medium">{diagnostic ? 'Available' : 'Not available'}</div>
            </div>
            {diagnostic && (
              <div className="text-right">
                <div className="text-small text-content-muted mb-1">Latest Run</div>
                <div className="text-section font-mono">{new Date(diagnostic.content.timestamp).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</div>
              </div>
            )}
          </div>
          
          {diagnostic && (
            <div className="mb-6 bg-surface-secondary/50 rounded p-4 font-mono text-[11px] leading-tight overflow-x-auto text-content-muted">
              <div>URL: {diagnostic.content.currentUrl}</div>
              <div className="mt-2">LinkedIn visible cards: {diagnostic.content.candidateCounts?.possibleResultCards || 0}</div>
              <div>Company links detected: {diagnostic.content.candidateCounts?.companyLinks || 0}</div>
              <div className="mt-2 text-semantic-success">Valid organizations extracted: {diagnostic.content.extractionMetrics?.validCount || 0}</div>
              <div className="text-semantic-danger">Extraction failures: {diagnostic.content.extractionMetrics?.failureCount || 0}</div>
              <div className="mt-4 text-[10px] break-all opacity-50">Path: {diagnostic.path}</div>
            </div>
          )}

          <div className="flex gap-3">
            <Button variant="secondary" onClick={handleOpenDiagnostic} disabled={!diagnostic}>
              <FileText className="w-4 h-4 mr-2" />
              Open Diagnostic
            </Button>
            <Button variant="secondary" onClick={handleOpenFolder}>
              <FolderOpen className="w-4 h-4 mr-2" />
              Open Folder
            </Button>
          </div>
        </Card>

      </div>

      <div className="mt-12 pt-8 border-t border-border">
        <h2 className="text-section font-medium text-content mb-1">Safety Governor — Development Tests</h2>
        <p className="text-small text-content-muted mb-6 italic">
          Development simulation — no external platform action performed.
        </p>

        <div className="flex flex-wrap gap-3 mb-6">
          <Button variant="secondary" onClick={handleTestExecution}>
            Test Execution
          </Button>
          <Button variant="secondary" onClick={handleTestLimit}>
            Test Limit (2)
          </Button>
          <Button variant="secondary" onClick={handleTestCircuitBreaker} className="border-semantic-danger/30 text-semantic-danger">
            Test Circuit Breaker
          </Button>
          <Button variant="secondary" onClick={handleTestFailClosed} className="border-semantic-danger/30 text-semantic-danger">
            Test Fail-Closed
          </Button>
          <Button variant="tertiary" onClick={handleResetTestState}>
            Reset Test State
          </Button>
        </div>

        {testResult && (
          <Card className="p-5 border-dashed bg-surface-secondary/30">
            <h4 className="text-small font-medium text-content-muted mb-4 uppercase tracking-wider">Latest test result</h4>
            <div className="grid grid-cols-[100px_1fr] gap-y-3 text-small">
              <div className="text-content-muted">Action:</div>
              <div className="text-content font-medium">{testResult.actionName}</div>
              
              <div className="text-content-muted">Decision:</div>
              <div>
                <StatusBadge 
                  status={testResult.decision === 'ALLOWED' ? 'success' : 'danger'} 
                  label={testResult.decision} 
                />
              </div>
              
              <div className="text-content-muted">Reason:</div>
              <div className={testResult.decision === 'BLOCKED' ? 'text-semantic-danger' : 'text-content'}>
                {testResult.reason}
              </div>
              
              <div className="text-content-muted">Time:</div>
              <div className="text-content">{testResult.timestamp}</div>
              
              <div className="text-content-muted">State:</div>
              <div className="text-content-tertiary">{testResult.stateDesc}</div>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
