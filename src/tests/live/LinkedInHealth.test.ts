// @ts-nocheck
import { checkBrowserHealth, openBrowserAndNavigate, ensureBrowserRunning } from '../../../electron/playwrightLinkedIn';
import { chromium } from 'playwright';

export async function runHealthCheckDiagnostic() {
  console.log('--- STARTING HEALTH CHECK DIAGNOSTIC ---');
  try {
    // 1. Initial State
    const initHealth = await checkBrowserHealth();
    if (initHealth !== 'not_running') {
      console.error('[DIAGNOSTIC] Expected not_running, got:', initHealth);
      return false;
    }

    // 2. Open browser to a neutral page
    await openBrowserAndNavigate('about:blank');
    const blankHealth = await checkBrowserHealth();
    // about:blank is not linkedin/login, so without li_at it will default to login_required or not_running
    console.log('[DIAGNOSTIC] Health on neutral page:', blankHealth);
    
    // 3. Test ensureBrowserRunning reuse
    const ensure1 = await ensureBrowserRunning();
    console.log('[DIAGNOSTIC] Ensure 1:', ensure1);
    const ensure2 = await ensureBrowserRunning();
    console.log('[DIAGNOSTIC] Ensure 2:', ensure2);
    
    return true;
  } catch (e) {
    console.error(e);
    return false;
  }
}

const isMain = import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}`;
if (isMain || process.argv[1].includes('LinkedInHealth.test')) {
  runHealthCheckDiagnostic().then(success => {
    if (!success) process.exit(1);
    process.exit(0);
  });
}
