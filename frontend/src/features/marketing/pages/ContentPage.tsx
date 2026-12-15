import { ContentTable } from '@/features/marketing/components/ContentTable';
import { Card, PageHead } from '@/shared/ui';

export function ContentPage() {
  return (
    <div>
      <PageHead title="Content" sub="Every video and post across clients. Click a row for stages, publishing and ads." />
      <Card>
        <ContentTable />
      </Card>
    </div>
  );
}
