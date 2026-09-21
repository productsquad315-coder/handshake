import { ReplyIntent } from '@/data/mock';

interface LexiconRule {
  intent: ReplyIntent;
  keywords: string[];
}

// Strict precedence order: auto_reply > hard_no > angry > referral > defer > positive > question > unclear
const DEFAULT_LEXICON: LexiconRule[] = [
  {
    intent: 'auto_reply',
    keywords: ['out of office', 'ooo', 'automated reply', 'away from my desk', 'vacation']
  },
  {
    intent: 'hard_no',
    keywords: ['not interested', 'unsubscribe', 'take me off', 'remove me', 'stop', 'no thanks', 'no thank you']
  },
  {
    intent: 'angry',
    keywords: ['fuck', 'spam', 'never contact me', 'report', 'harass']
  },
  {
    intent: 'referral',
    keywords: ['speak to', 'reach out to', 'contact', 'forwarding to', 'the right person']
  },
  {
    intent: 'defer',
    keywords: ['check back in', 'reach out next', 'not right now', 'timing is bad', 'too busy', 'try again']
  },
  {
    intent: 'positive',
    keywords: [
      'sounds good',
      'sounds great',
      'sounds interesting',
      'interested',
      'happy to',
      'sure',
      'send over',
      'book',
      'calendar',
      'what times',
      'what time works',
      'what times work',
      'let\'s chat',
      'send some times',
      'would love to',
      'tell me more',
      'yes'
    ]
  },
  {
    intent: 'question',
    keywords: ['how much', 'pricing', 'can you', 'do you', 'what about', '?']
  }
];

export interface ClassificationResult {
  intent: ReplyIntent;
  matchedRule?: string;
  matchedSpan?: string;
}

export class ReplyClassifier {
  constructor(private lexicon: LexiconRule[] = DEFAULT_LEXICON) {}

  classify(content: string): ClassificationResult {
    const text = content.toLowerCase();

    for (const rule of this.lexicon) {
      for (const keyword of rule.keywords) {
        if (text.includes(keyword.toLowerCase())) {
          return {
            intent: rule.intent,
            matchedRule: keyword,
            matchedSpan: this.extractSpan(content, keyword)
          };
        }
      }
    }

    return { intent: 'unclear' };
  }

  private extractSpan(content: string, keyword: string): string {
    const idx = content.toLowerCase().indexOf(keyword.toLowerCase());
    if (idx === -1) return keyword;
    
    // Extract a bit of context around the match
    const start = Math.max(0, idx - 15);
    const end = Math.min(content.length, idx + keyword.length + 15);
    let span = content.substring(start, end);
    if (start > 0) span = '...' + span;
    if (end < content.length) span = span + '...';
    return span;
  }
}
