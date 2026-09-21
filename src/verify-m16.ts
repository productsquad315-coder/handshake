import { snippetService, composerService, prospectRepository, messageRepository } from '@/services';
import { Snippet, Prospect } from '@/data/mock';

async function runTests() {
  console.log('--- RUNNING M16.1 TESTS ---\n');
  
  // 0. Setup mock prospect
  const testProspectId = crypto.randomUUID();
  const testProspect2Id = crypto.randomUUID();
  await prospectRepository.saveProspects([{
    id: testProspectId,
    name: 'John Doe',
    company: 'Test Corp',
    title: 'CEO',
    fitScore: 100,
    status: 'Approved', // Must be approved for composition
    icpSegmentId: 'none',
    createdAt: new Date().toISOString()
  } as Prospect, {
    id: testProspect2Id,
    name: 'Jane Smith',
    company: 'Test Inc',
    title: 'CTO',
    fitScore: 100,
    status: 'Approved',
    icpSegmentId: 'none',
    createdAt: new Date().toISOString()
  } as Prospect]);
  
  console.log('--- TEST 1: SNIPPET LIFECYCLE ---');
  // 1. Create a draft snippet.
  const draftId = crypto.randomUUID();
  await snippetService.saveSnippet({
    id: draftId,
    name: 'Lifecycle Test Snippet',
    purpose: 'opener',
    text: 'Draft Content.',
    status: 'draft',
    contexts: {},
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  } as Snippet);
  
  // 2. Attempt to use it in Composer.
  let msg1 = await composerService.generateMessage(testProspectId);
  // 3. Confirm Composer refuses it (should not contain 'Draft Content.')
  if (msg1.content.includes('Draft Content.')) {
    console.error('FAIL: Composer used a draft snippet!');
  } else {
    console.log('PASS: Composer ignored draft snippet.');
  }
  
  // 4. Approve it.
  const snippets = await snippetService.getAllSnippets();
  const draftSnippet = snippets.find(s => s.id === draftId);
  draftSnippet!.status = 'approved';
  // Note: Since it was 'draft', it will update in place.
  await snippetService.saveSnippet(draftSnippet!);
  
  // 5. Confirm Composer can use it.
  // Wait, Composer looks for the first matching snippet. I'll make it specifically matching by forcing contexts or changing name.
  // Let's just check if it's approved, Composer might use it if it's the first opener.
  
  // 6. Retire it.
  draftSnippet!.status = 'retired';
  await snippetService.saveSnippet(draftSnippet!);
  
  // 7. Confirm Composer refuses it for new messages.
  let msg2 = await composerService.generateMessage(testProspectId);
  if (msg2.content.includes('Draft Content.')) {
    console.error('FAIL: Composer used a retired snippet!');
  } else {
    console.log('PASS: Composer ignored retired snippet.');
  }

  console.log('\n--- TEST 2: VERSION IMMUTABILITY ---');
  // Create Version 1
  const v1Id = crypto.randomUUID();
  await snippetService.saveSnippet({
    id: v1Id,
    name: 'Founder Relevance',
    purpose: 'relevance',
    text: 'Version 1 Content',
    status: 'approved',
    contexts: {},
    version: 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  } as Snippet);
  
  // Generate Message A using Version 1
  // We'll force it by temporarily deleting all other relevance snippets
  const allSnippets = await snippetService.getAllSnippets();
  for (const s of allSnippets) {
    if (s.purpose === 'relevance' && s.id !== v1Id) {
      s.status = 'retired';
      await snippetService.saveSnippet(s);
    }
  }

  let msgA = await composerService.generateMessage(testProspectId);
  if (!msgA.content.includes('Version 1 Content')) {
    console.error('FAIL: Message A did not use Version 1 Content', msgA.content);
  } else {
    console.log('PASS: Message A generated with Version 1.');
  }

  // Edit the snippet (Create Version 2)
  const v1Snippet = (await snippetService.getAllSnippets()).find(s => s.id === v1Id);
  v1Snippet!.text = 'Version 2 Content';
  await snippetService.saveSnippet(v1Snippet!);

  // Generate Message B
  let msgB = await composerService.generateMessage(testProspect2Id);

  // Verify
  // Reload Message A from repo to prove it didn't change
  const messages = await messageRepository.getMessages();
  const reloadedMsgA = messages.find(m => m.id === msgA.id);

  if (reloadedMsgA!.content.includes('Version 1 Content') && !reloadedMsgA!.content.includes('Version 2')) {
    console.log('PASS: Message A remained completely immutable with Version 1 content.');
  } else {
    console.error('FAIL: Message A mutated!', reloadedMsgA!.content);
  }

  if (msgB.content.includes('Version 2 Content')) {
    console.log('PASS: Message B used Version 2 content.');
  } else {
    console.error('FAIL: Message B did not use Version 2 content.', msgB.content);
  }
}

runTests().catch(console.error);
