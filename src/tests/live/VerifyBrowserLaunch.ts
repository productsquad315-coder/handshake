// @ts-nocheck
import { chromium } from 'playwright';
import url from 'url';

export async function runBrowserLaunchDiagnostic() {
  console.log('--- STARTING BROWSER LAUNCH DIAGNOSTIC ---');
  let browser = null;

  try {
    console.log('[DIAGNOSTIC] Attempting Playwright chromium.launch() with channel: chrome');
    browser = await chromium.launch({
      headless: false,
      channel: 'chrome',
    });
    console.log('[DIAGNOSTIC] SUCCESS: Chromium launched natively via chrome channel.');
    
    const context = await browser.newContext();
    const page = await context.newPage();
    console.log('[DIAGNOSTIC] SUCCESS: Browser Context and Page created.');
    
    await page.goto('about:blank');
    console.log('[DIAGNOSTIC] SUCCESS: Page navigated successfully.');
    
    return true;
  } catch (err: any) {
    console.error('[DIAGNOSTIC] FAILED during chrome channel launch.');
    console.error(err);

    try {
      console.log('[DIAGNOSTIC] Attempting fallback: msedge');
      browser = await chromium.launch({
        headless: false,
        channel: 'msedge',
      });
      console.log('[DIAGNOSTIC] SUCCESS: Chromium launched natively via msedge channel.');
      return true;
    } catch (err2: any) {
       console.error('[DIAGNOSTIC] FAILED during msedge channel launch.');
       console.error(err2);
       return false;
    }
  } finally {
    if (browser) {
      await browser.close();
      console.log('[DIAGNOSTIC] Browser closed.');
    }
  }
}

const isMain = import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}`;
if (isMain || process.argv[1].includes('VerifyBrowserLaunch')) {
  runBrowserLaunchDiagnostic().then(success => {
    if (!success) process.exit(1);
    process.exit(0);
  });
}
