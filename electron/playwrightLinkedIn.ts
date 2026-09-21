import { chromium, BrowserContext, Page, Browser } from 'playwright';

let browser: Browser | null = null;
let context: BrowserContext | null = null;
let page: Page | null = null;

// Ensure we only touch linkedin URLs
const ALLOWED_URL_PATTERN = /^https:\/\/(www\.)?linkedin\.com\/.*/;

export async function checkBrowserHealth() {
  console.log('[MAIN] linkedin_browser_health_checked');
  if (!browser || !context || !page || page.isClosed()) {
    console.log('[MAIN] linkedin_browser_health_result: not_running');
    return 'not_running';
  }
  
  try {
    const url = page.url();
    if (url.includes('linkedin.com/checkpoint/')) {
      console.log('[MAIN] linkedin_browser_health_result: challenge');
      return 'challenge';
    }
    if (url.includes('linkedin.com/login')) {
      console.log('[MAIN] linkedin_browser_health_result: login_required (url)');
      return 'login_required';
    }
    
    // Most robust check: li_at cookie presence
    const cookies = await context.cookies();
    const hasLiAt = cookies.some(c => c.name === 'li_at');
    
    if (hasLiAt) {
      console.log('[MAIN] linkedin_browser_health_result: ready (li_at cookie present)');
      return 'ready';
    }

    // Fallback: check DOM for common auth indicators if cookie somehow hidden
    const isAuthDOM = await page.evaluate(() => {
        return !!(document.querySelector('.global-nav') || document.querySelector('#global-nav') || document.querySelector('.global-nav__me'));
    }).catch(() => false);
    
    if (isAuthDOM) {
      console.log('[MAIN] linkedin_browser_health_result: ready (DOM verified)');
      return 'ready';
    }
    
    console.log('[MAIN] linkedin_browser_health_result: login_required (no cookie/DOM)');
    return 'login_required';
  } catch (e: any) {
    console.error('[MAIN] checkBrowserHealth error:', e.message);
    return 'error';
  }
}

export async function openBrowserAndNavigate(url: string = 'https://www.linkedin.com/') {
  if (!ALLOWED_URL_PATTERN.test(url)) throw new Error('Unsafe URL rejected.');

  if (!browser) {
    console.log('[MAIN] linkedin_browser_launch_started');
    try {
      browser = await chromium.launch({
        headless: false,
        channel: 'chrome',
      });
      console.log('[MAIN] linkedin_browser_launch_succeeded (chrome)');
    } catch (e1: any) {
      console.log(`[MAIN] linkedin_browser_launch_failed (chrome): ${e1.message}`);
      try {
        console.log('[MAIN] Attempting fallback to msedge...');
        browser = await chromium.launch({
          headless: false,
          channel: 'msedge',
        });
        console.log('[MAIN] linkedin_browser_launch_succeeded (msedge)');
      } catch (e2: any) {
        console.log(`[MAIN] linkedin_browser_launch_failed (msedge): ${e2.message}`);
        throw new Error(`Browser launch failed. Chrome/Edge not found or Playwright runner failed. Details: ${e1.message}`);
      }
    }
    
    context = await browser.newContext();
    page = await context.newPage();
  } else if (!page || page.isClosed()) {
    console.log('[MAIN] linkedin_browser_already_running, recreating page');
    page = await context!.newPage();
  } else {
    console.log('[MAIN] linkedin_browser_already_running');
  }

  await page.goto(url, { waitUntil: 'domcontentloaded' });
  const health = await checkBrowserHealth();
  console.log(`[MAIN] linkedin_browser_health_result: ${health}`);
  return { success: true, health };
}

export async function extractProfileData(url: string) {
  if (!ALLOWED_URL_PATTERN.test(url)) throw new Error('Unsafe URL rejected.');
  
  const health = await checkBrowserHealth();
  if (health !== 'ready') return { success: false, health };

  await page!.goto(url, { waitUntil: 'domcontentloaded' });

  // Add a small delay for react rendering
  await page!.waitForTimeout(2000);

  // Re-check health after navigation
  const newHealth = await checkBrowserHealth();
  if (newHealth !== 'ready') return { success: false, health: newHealth };

  const extracted = await page!.evaluate(() => {
    const getVisibleText = (selector: string) => {
      const el = document.querySelector(selector) as HTMLElement;
      return el ? el.innerText.trim() : null;
    };

    // Note: These selectors are approximations for the MVP
    const fullName = getVisibleText('h1.text-heading-xlarge');
    let firstName, lastName;
    if (fullName) {
      const parts = fullName.split(' ');
      firstName = parts[0];
      lastName = parts.slice(1).join(' ');
    }

    const headline = getVisibleText('.text-body-medium.break-words');
    const location = getVisibleText('.text-body-small.inline.t-black--light.break-words');
    const currentCompany = getVisibleText('.pv-text-details__right-panel .inline-show-more-text');
    
    const about = getVisibleText('#about ~ .display-flex .visually-hidden') || getVisibleText('.pv-about-section .visually-hidden');
    
    const openToWork = !!document.querySelector('.pv-top-card-profile-picture__image--showcase[alt*="Open to work"]');
    
    // Connection State
    let connectionState = 'unknown';
    const actionButtons = Array.from(document.querySelectorAll('.pvs-profile-actions button'));
    if (actionButtons.some(b => (b as HTMLElement).innerText.includes('Message'))) {
      connectionState = 'connected';
    } else if (actionButtons.some(b => (b as HTMLElement).innerText.includes('Pending'))) {
      connectionState = 'pending';
    } else if (actionButtons.some(b => (b as HTMLElement).innerText.includes('Connect'))) {
      connectionState = 'not_connected';
    }

    return {
      name: fullName,
      firstName,
      lastName,
      headline,
      location,
      currentCompany,
      about,
      openToWork,
      connectionState,
      extractedAt: new Date().toISOString()
    };
  });

  return { success: true, health: 'ready', data: extracted };
}

export async function executeSearch(spec: any) {
  console.log('[MAIN] linkedin_search_started M35.12', spec);
  const health = await checkBrowserHealth();
  if (health !== 'ready') return { success: false, health };

  const allResults = new Map<string, any>();
  const entityPath = (spec.entityType === 'company' || spec.entityType === 'organization') ? 'companies' : 'people';
  
  const queriesToRun = spec.keywordQueries && spec.keywordQueries.length > 0 
    ? spec.keywordQueries.slice(0, 4) 
    : [spec.keywords || ''];

  let geoUrnParam = '';
  let industryUrnParam = '';
  let sizeUrnParam = '';

  for (let i = 0; i < queriesToRun.length; i++) {
    const query = queriesToRun[i];
    let url = `https://www.linkedin.com/search/results/${entityPath}/`;
    const params = new URLSearchParams();
    
    if (query) params.append('keywords', query);
    if (spec.title && entityPath !== 'companies') params.append('title', spec.title);
    
    // For people search, params are directly appended. For companies, we use UI filters on loop 0.
    const loc = spec.locations && spec.locations.length > 0 ? spec.locations[0] : spec.location;
    if (loc && entityPath !== 'companies') params.append('location', loc);
    
    const ind = spec.industries && spec.industries.length > 0 ? spec.industries[0] : spec.industry;
    if (ind && entityPath !== 'companies') params.append('industry', ind);
    
    let finalUrl = url;
    if (params.toString()) finalUrl += '?' + params.toString();

    if (geoUrnParam) finalUrl += (finalUrl.includes('?') ? '&' : '?') + geoUrnParam;
    if (industryUrnParam) finalUrl += (finalUrl.includes('?') ? '&' : '?') + industryUrnParam;
    if (sizeUrnParam) finalUrl += (finalUrl.includes('?') ? '&' : '?') + sizeUrnParam;

    const diagnostics: any = {
      intent: {
        keyword: query || '',
        locations: spec.locations || [],
        industries: spec.industries || [],
        companySizes: spec.companySizeBuckets || [],
        exactGeography: spec.exactGeography || [],
        generatedAt: new Date().toISOString()
      },
      searchExecution: {
        keyword: query || '',
        searchUrlBeforeFilters: finalUrl,
        searchUrlAfterFilters: '',
        pageTitle: ''
      },
      filterRuntime: {
        allFiltersClicked: false,
        location: { requested: spec.locations || [], drawerFound: false, inputFound: false, suggestionsObserved: [] as string[], selectionAttempted: false, selectionVerified: false },
        industry: { requested: spec.industries || [], drawerFound: false, inputFound: false, suggestionsObserved: [] as string[], selectionAttempted: false, selectionVerified: false },
        companySize: { requested: spec.companySizeBuckets || [], drawerFound: false, optionsObserved: [] as string[], selectionAttempted: false, selectionVerified: false },
        showResultsClicked: false
      },
      resultInspection: { companyLinksFound: 0, candidateAnchors: 0, validOrganizations: 0, extractionFailures: 0 },
      sampleCompanies: [] as any[]
    };

    console.log(`[MAIN] linkedin_search_executing_query: ${finalUrl}`);
    await page!.goto(finalUrl, { waitUntil: 'domcontentloaded' });
    await page!.waitForTimeout(3000);

    diagnostics.searchExecution.pageTitle = await page!.title();

    // ==========================================
    // PHASE 1: FILTER INTERACTION
    // ==========================================
    if (i === 0 && entityPath === 'companies' && (!geoUrnParam && !industryUrnParam && !sizeUrnParam)) {
      const hasLoc = spec.locations && spec.locations.length > 0;
      const hasInd = spec.industries && spec.industries.length > 0;
      const hasSize = spec.companySizeBuckets && spec.companySizeBuckets.length > 0;
      
      if (hasLoc || hasInd || hasSize) {
        try {
          console.log('[MAIN] linkedin_search_applying_filters_via_ui');
          await page!.waitForTimeout(2000);
          
          let allFiltersBtn = page!.locator('button', { hasText: 'All filters' }).first();
          if (await allFiltersBtn.count() === 0 || !(await allFiltersBtn.isVisible())) {
              allFiltersBtn = page!.getByRole('button', { name: /All filters/i }).first();
          }
          if (await allFiltersBtn.count() === 0 || !(await allFiltersBtn.isVisible())) {
              allFiltersBtn = page!.locator('button.search-reusables__filter-pill-button', { hasText: /All filters/i }).first();
          }

          if (await allFiltersBtn.count() > 0 && await allFiltersBtn.isVisible()) {
            diagnostics.filterRuntime.allFiltersClicked = true;
            await allFiltersBtn.click();
            
            // Wait for drawer
            await page!.waitForSelector('.search-reusables__filter-list, [role="dialog"], .artdeco-modal', { timeout: 5000 }).catch(() => null);
            await page!.waitForTimeout(1000);

            // -- LOCATION --
            if (hasLoc) {
              const exactLoc = spec.locations[0];
              const locFieldset = page!.locator('fieldset').filter({ hasText: 'Locations' }).first();
              if (await locFieldset.count() > 0) {
                diagnostics.filterRuntime.location.drawerFound = true;
                const locInput = locFieldset.getByRole('combobox').first();
                if (await locInput.count() === 0) {
                  // fallback
                  const inputAlt = locFieldset.locator('input[type="text"]').first();
                  if (await inputAlt.count() > 0) {
                    diagnostics.filterRuntime.location.inputFound = true;
                    await inputAlt.click();
                    await inputAlt.pressSequentially(exactLoc, { delay: 50 });
                  }
                } else {
                  diagnostics.filterRuntime.location.inputFound = true;
                  await locInput.click();
                  await locInput.pressSequentially(exactLoc, { delay: 50 });
                }

                if (diagnostics.filterRuntime.location.inputFound) {
                  await page!.waitForTimeout(2500); // Wait for autocomplete
                  
                  // Read suggestions
                  const suggestions = await locFieldset.locator('.search-typeahead-v2__hit-info, .basic-typeahead__selectable').allInnerTexts().catch(()=>[]);
                  diagnostics.filterRuntime.location.suggestionsObserved = suggestions;
                  
                  // Attempt selection
                  diagnostics.filterRuntime.location.selectionAttempted = true;
                  await page!.keyboard.press('ArrowDown');
                  await page!.waitForTimeout(500);
                  await page!.keyboard.press('Enter');
                  await page!.waitForTimeout(1000);

                  // Verify selection by looking for the added pill inside the fieldset
                  const selectedPills = await locFieldset.locator('li button[aria-label*="' + exactLoc.split(',')[0] + '"], input:checked').count();
                  if (selectedPills > 0) diagnostics.filterRuntime.location.selectionVerified = true;
                }
              }
            }

            // -- INDUSTRY --
            if (hasInd) {
              const exactInd = spec.industries[0];
              const indFieldset = page!.locator('fieldset').filter({ hasText: 'Industry' }).first();
              if (await indFieldset.count() > 0) {
                diagnostics.filterRuntime.industry.drawerFound = true;
                const indInput = indFieldset.getByRole('combobox').first();
                let targetInput = indInput;
                if (await indInput.count() === 0) {
                  targetInput = indFieldset.locator('input[type="text"]').first();
                }
                if (await targetInput.count() > 0) {
                  diagnostics.filterRuntime.industry.inputFound = true;
                  await targetInput.click();
                  await targetInput.pressSequentially(exactInd, { delay: 50 });
                  await page!.waitForTimeout(2500);

                  const suggestions = await indFieldset.locator('.search-typeahead-v2__hit-info, .basic-typeahead__selectable').allInnerTexts().catch(()=>[]);
                  diagnostics.filterRuntime.industry.suggestionsObserved = suggestions;
                  
                  diagnostics.filterRuntime.industry.selectionAttempted = true;
                  await page!.keyboard.press('ArrowDown');
                  await page!.waitForTimeout(500);
                  await page!.keyboard.press('Enter');
                  await page!.waitForTimeout(1000);

                  const selectedPills = await indFieldset.locator('li button[aria-label*="' + exactInd.split(' ')[0] + '"], input:checked').count();
                  if (selectedPills > 0) diagnostics.filterRuntime.industry.selectionVerified = true;
                }
              }
            }

            // -- COMPANY SIZE --
            if (hasSize) {
              const sizeFieldset = page!.locator('fieldset').filter({ hasText: 'Company size' }).first();
              if (await sizeFieldset.count() > 0) {
                diagnostics.filterRuntime.companySize.drawerFound = true;
                const labels = await sizeFieldset.locator('label').allInnerTexts().catch(()=>[]);
                diagnostics.filterRuntime.companySize.optionsObserved = labels;
                
                for (const size of spec.companySizeBuckets) {
                  diagnostics.filterRuntime.companySize.selectionAttempted = true;
                  const sizeBtn = sizeFieldset.locator('label', { hasText: size }).first();
                  if (await sizeBtn.count() > 0) {
                     await sizeBtn.click({ force: true });
                     await page!.waitForTimeout(500);
                     // Verify
                     diagnostics.filterRuntime.companySize.selectionVerified = true; // Best effort verification
                  }
                }
              }
            }

            // Click Show Results
            let showResultsBtn = page!.locator('button', { hasText: /Show results/i }).first();
            if (await showResultsBtn.count() === 0 || !(await showResultsBtn.isVisible())) {
               showResultsBtn = page!.getByRole('button', { name: /Apply current filters/i }).first();
            }
            
            if (await showResultsBtn.count() > 0 && await showResultsBtn.isVisible()) {
              diagnostics.filterRuntime.showResultsClicked = true;
              await showResultsBtn.click();
              await page!.waitForTimeout(5000); // Crucial wait for results to refresh
              
              const newUrl = new URL(page!.url());
              const hqGeo = newUrl.searchParams.get('companyHqGeo');
              if (hqGeo) geoUrnParam = `companyHqGeo=${encodeURIComponent(hqGeo)}`;
              
              const indParam = newUrl.searchParams.get('companyIndustry');
              if (indParam) industryUrnParam = `companyIndustry=${encodeURIComponent(indParam)}`;

              const sizeParam = newUrl.searchParams.get('companySize');
              if (sizeParam) sizeUrnParam = `companySize=${encodeURIComponent(sizeParam)}`;
            }
          }
        } catch (e: any) {
          console.log('[MAIN] Failed to apply filters via UI', e.message);
        }
      }
    }

    diagnostics.searchExecution.searchUrlAfterFilters = page!.url();

    const searchHealth = await checkBrowserHealth();
    if (searchHealth !== 'ready') {
       return { success: false, health: searchHealth };
    }

    // ==========================================
    // PHASE 2: EXTRACTION
    // ==========================================
    const payload = await page!.evaluate((isCompany) => {
      const diag: any = {
        resultInspection: { companyLinksFound: 0, candidateAnchors: 0, validOrganizations: 0, extractionFailures: 0 },
        sampleCompanies: [],
        parsed: []
      };

      // Find ALL links containing /company/
      const allAnchors = Array.from(document.querySelectorAll('a[href*="/company/"]')) as HTMLAnchorElement[];
      diag.resultInspection.companyLinksFound = allAnchors.length;

      const dedupeMap = new Map();

      allAnchors.forEach(a => {
        const hrefRaw = a.href.split('?')[0].replace(/\/$/, '').toLowerCase();
        
        // Exclude navigation, life, jobs, about, and the linkedin master page
        if (hrefRaw.includes('/life') || hrefRaw.includes('/jobs') || hrefRaw.includes('/about') || hrefRaw.includes('linkedin.com/company/linkedin')) {
          return;
        }
        
        diag.resultInspection.candidateAnchors++;

        let name = '';
        const ariaLabel = a.getAttribute('aria-label') || '';
        const title = a.getAttribute('title') || '';
        const rawText = a.innerText.trim();

        if (ariaLabel && ariaLabel.toLowerCase().includes('view') && ariaLabel.toLowerCase().includes('profile')) {
            name = ariaLabel.replace(/View/i, '').replace(/profile/i, '').replace(/'s/g, '').trim();
        } else if (title) {
            name = title.trim();
        } else if (rawText && rawText.length > 1 && !rawText.includes('\n')) {
            name = rawText;
        } else {
            const hiddenSpan = a.querySelector('span[aria-hidden="true"]');
            if (hiddenSpan && (hiddenSpan as HTMLElement).innerText.trim().length < 100) {
                name = (hiddenSpan as HTMLElement).innerText.trim();
            } else {
               const firstLine = rawText.split('\n')[0].trim();
               if (firstLine.length > 1 && firstLine.length < 100) name = firstLine;
            }
        }

        // Walk up DOM to find the bounding result card
        let ancestor = a.parentElement;
        let ancestorText = '';
        let depth = 0;
        let ancestorClass = '';
        while (ancestor && depth < 6 && ancestor.tagName !== 'BODY') {
            if (ancestor.innerText.length > 40 && ancestor.innerText.length < 1500) {
                ancestorText = ancestor.innerText.replace(/\n/g, '  ');
                ancestorClass = ancestor.className;
                break;
            }
            ancestor = ancestor.parentElement;
            depth++;
        }

        if (diag.sampleCompanies.length < 5) {
            diag.sampleCompanies.push({
                href: hrefRaw,
                anchorText: rawText.substring(0, 100).replace(/\n/g, ' '),
                ariaLabel,
                title,
                ancestorClass,
                ancestorTextPreview: ancestorText.substring(0, 150)
            });
        }

        // STRICT EXTRACTION GATE
        if (!name || name.toLowerCase() === 'unknown' || name.length > 100) {
            diag.resultInspection.extractionFailures++;
            return;
        }

        // If we haven't processed this exact canonical URL, or if we found a better name
        if (!dedupeMap.has(hrefRaw)) {
            dedupeMap.set(hrefRaw, { name, ancestorText, href: hrefRaw });
        } else {
            const existing = dedupeMap.get(hrefRaw);
            // If the old one was poorly parsed and this one is better
            if (existing.name.length < name.length && name.length < 60) {
               existing.name = name;
            }
        }
      });

      diag.resultInspection.validOrganizations = dedupeMap.size;

      // Convert deduplicated map to final output format
      dedupeMap.forEach(data => {
        // Attempt to extract location from the ancestor text (crude fallback if needed)
        // Usually, location is on the second or third line in the card, but exact parsing is brittle.
        // We will just leave it as NOT_OBSERVED or parse basic heuristics.
        diag.parsed.push({
          linkedinUrl: data.href,
          name: data.name,
          headline: 'NOT_OBSERVED',
          location: 'NOT_OBSERVED',
          currentCompany: isCompany ? data.name : 'NOT_OBSERVED',
          connectionState: 'unknown',
          extractedAt: new Date().toISOString()
        });
      });
      
      return diag;
    }, entityPath === 'companies');

    diagnostics.resultInspection = payload.resultInspection;
    diagnostics.sampleCompanies = payload.sampleCompanies;

    payload.parsed.forEach((r: any) => allResults.set(r.linkedinUrl, r));

    // Save forensic diagnostic JSON
    try {
      const { app } = require('electron');
      const diagDir = require('path').join(app.getPath('userData'), 'diagnostics');
      if (!require('fs').existsSync(diagDir)) {
        require('fs').mkdirSync(diagDir, { recursive: true });
      }
      const diagPath = require('path').join(diagDir, 'm35.12_linkedin_runtime.json');
      require('fs').writeFileSync(diagPath, JSON.stringify(diagnostics, null, 2));
      console.log('[MAIN] linkedin_runtime_diagnostics_saved', diagPath);
    } catch(e: any) {
      console.log('[MAIN] diagnostic_write_failed', e.message);
    }
  }

  console.log(`[MAIN] linkedin_search_completed. Found ${allResults.size} unique valid prospects.`);
  return { success: true, health: 'ready', results: Array.from(allResults.values()) };
}

export async function ensureBrowserRunning() {
  console.log('[MAIN] linkedin_browser_ensure_requested');
  if (browser && context && page && !page.isClosed()) {
    console.log('[MAIN] linkedin_login_recheck_requested (reusing existing page)');
    const health = await checkBrowserHealth();
    console.log(`[MAIN] linkedin_browser_health_recheck_result: ${health}`);
    return { success: true, health };
  }
  return await openBrowserAndNavigate('https://www.linkedin.com/');
}


export async function discoverPeople(companyUrl: string) {
  console.log('[MAIN] linkedin_discover_people_started', companyUrl);
  
  const diagnostics: any = {
    intent: { companyUrl, generatedAt: new Date().toISOString() },
    browserHealthCheck: 'pending',
    peopleUrlNavigated: '',
    scrollsExecuted: 0,
    cardsFound: 0,
    validPeopleExtracted: 0,
    samplePeople: []
  };

  const health = await checkBrowserHealth();
  diagnostics.browserHealthCheck = health;
  
  if (health !== 'ready') {
     _saveDiscoverDiagnostic(diagnostics);
     return { success: false, health, results: [] };
  }

  try {
    let peopleUrl = companyUrl;
    if (!peopleUrl.endsWith('/')) peopleUrl += '/';
    if (!peopleUrl.endsWith('people/')) peopleUrl += 'people/';
    
    diagnostics.peopleUrlNavigated = peopleUrl;

    await page!.goto(peopleUrl, { waitUntil: 'domcontentloaded' });
    await page!.waitForTimeout(3000); // wait for network

    // Scroll down to load a few people
    await page!.evaluate(() => window.scrollBy(0, 800));
    await page!.waitForTimeout(2000);
    await page!.evaluate(() => window.scrollBy(0, 800));
    await page!.waitForTimeout(2000);

    diagnostics.scrollsExecuted = 2;
    const extracted = await page!.evaluate(() => {
      const results: any[] = [];
      const cards = Array.from(document.querySelectorAll('.org-people-profile-card, .org-people-profiles-module__profile-list li'));
      
      cards.forEach(card => {
        const link = card.querySelector('a.app-aware-link');
        if (!link) return;
        const href = (link as HTMLAnchorElement).href;
        
        // Find name
        let name = '';
        const nameNode = card.querySelector('.org-people-profile-card__profile-title') || card.querySelector('.artdeco-entity-lockup__title');
        if (nameNode) {
            name = (nameNode as HTMLElement).innerText.trim();
        } else {
            name = (link as HTMLElement).innerText.trim();
        }
        
        // Find title
        let title = '';
        const titleNode = card.querySelector('.artdeco-entity-lockup__subtitle') || card.querySelector('.org-people-profile-card__profile-info');
        if (titleNode) {
            title = (titleNode as HTMLElement).innerText.trim();
        }

        if (name && !name.toLowerCase().includes('linkedin member')) {
          results.push({ name: name.split('\n')[0].trim(), title: title.split('\n')[0].trim(), linkedinUrl: href });
        }
      });
      return results;
    });

    diagnostics.cardsFound = extracted.length; // Approximate, just storing what we got
    diagnostics.validPeopleExtracted = extracted.length;
    diagnostics.samplePeople = extracted.slice(0, 5);
    
    _saveDiscoverDiagnostic(diagnostics);
    
    console.log(`[MAIN] linkedin_discover_people_completed. Found ${extracted.length}`);
    return { success: true, results: extracted };
  } catch (e: any) {
    diagnostics.error = e.message;
    _saveDiscoverDiagnostic(diagnostics);
    
    console.log('[MAIN] linkedin_discover_people_error', e.message);
    return { success: false, health: 'error', results: [] };
  }
}

function _saveDiscoverDiagnostic(diag: any) {
    try {
      const { app } = require('electron');
      const diagDir = require('path').join(app.getPath('userData'), 'diagnostics');
      if (!require('fs').existsSync(diagDir)) {
        require('fs').mkdirSync(diagDir, { recursive: true });
      }
      const diagPath = require('path').join(diagDir, 'm35.12_linkedin_discover_runtime.json');
      require('fs').writeFileSync(diagPath, JSON.stringify(diag, null, 2));
      console.log('[MAIN] linkedin_discover_diagnostics_saved', diagPath);
    } catch(e: any) {
      console.log('[MAIN] diagnostic_write_failed', e.message);
    }
}
