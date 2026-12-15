import { useSearchParams } from 'react-router-dom';
import { CalendarView } from '@/features/marketing/components/CalendarView';
import { PageHead } from '@/shared/ui';

export function CalendarPage() {
  const [sp] = useSearchParams();
  return (
    <div>
      <PageHead title="Content Calendar" sub="All clients in one calendar. Filter by client, plan, type, stage, status or team member." />
      <CalendarView key={sp.toString()} initialClientId={sp.get('client') ?? undefined} initialPlanId={sp.get('plan') ?? undefined} />
    </div>
  );
}
