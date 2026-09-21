// @ts-nocheck
import { MockLinkedInBrowserProvider } from '../services/providers/MockLinkedInBrowserProvider';

async function runTests() {
  const provider = new MockLinkedInBrowserProvider();
  
  console.log('Test 1: Initial state is not_running');
  let health = await provider.checkHealth();
  if (health !== 'not_running') throw new Error('Expected not_running initially');

  console.log('Test 2: ensureBrowserRunning launches browser and returns ready (mock)');
  const res = await provider.ensureBrowserRunning();
  if (!res.success || res.health !== 'ready') throw new Error('Expected ensureBrowserRunning to mock launch successfully');
  
  health = await provider.checkHealth();
  if (health !== 'ready') throw new Error('Expected health to be ready after launch');

  console.log('Test 3: Calling ensureBrowserRunning again reuses existing state');
  const res2 = await provider.ensureBrowserRunning();
  if (!res2.success || res2.health !== 'ready') throw new Error('Expected to reuse existing ready state');

  console.log('Test 4: Failures (Mock)');
  provider.setMockHealth('challenge');
  const res3 = await provider.ensureBrowserRunning();
  if (res3.health !== 'challenge') throw new Error('Expected challenge health state');

  console.log('All lifecycle tests passed.');
}
