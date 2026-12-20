import { ContentTable } from '@/features/marketing/components/ContentTable';
import { useContentUI } from '@/features/marketing/components/content/useContentUI';
import { useAuth } from '@/shared/hooks/auth';
import { Button, Card, PageHead } from '@/shared/ui';

export function ContentPage() {
  const { can } = useAuth();
  const ui = useContentUI();
  return (
    <div>
      <PageHead title="Content" sub="Every video and post across clients. Click a row for stages, publishing and ads.">
        {can('content', 'create') && <Button onClick={() => ui.add({})}>+ Add content</Button>}
      </PageHead>
      <Card>
        <ContentTable hideAdd />
      </Card>
      {ui.node}
    </div>
  );
}
