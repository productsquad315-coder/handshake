import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Layout';

const MOCK_MESSAGE_CATEGORIES = [
  { id: 'openers', name: 'Openers', count: 12 },
  { id: 'relevance', name: 'Relevance', count: 18 },
  { id: 'proof', name: 'Proof', count: 9 },
  { id: 'asks', name: 'Asks', count: 7 },
];

export function Messages() {
  return (
    <div>
      <PageHeader title="Messages" />
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {MOCK_MESSAGE_CATEGORIES.map((cat) => (
          <Card key={cat.id} className="p-6 cursor-pointer hover:border-border-strong transition-colors group">
            <h3 className="font-medium text-content mb-1 group-hover:text-content">{cat.name}</h3>
            <p className="text-small text-content-muted">{cat.count} variants</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
