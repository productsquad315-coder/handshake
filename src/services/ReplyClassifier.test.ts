import { strict as assert } from 'node:assert';
import { ReplyClassifier } from './ReplyClassifier';

export function runTests() {
  const classifier = new ReplyClassifier();

  // Test: Mixed Intent (Positive vs Question)
  const input = "Sounds good. What times work for you?";
  const result = classifier.classify(input);

  assert.equal(result.intent, 'positive', `Expected 'positive', got '${result.intent}'`);
  assert.equal(result.matchedRule, 'sounds good', `Expected matchedRule 'sounds good', got '${result.matchedRule}'`);

  console.log('✅ Test passed: Mixed intent correctly resolved to positive.');
  console.log(`Matched Rule: ${result.matchedRule}`);
  console.log(`Matched Span: ${result.matchedSpan}`);
}
