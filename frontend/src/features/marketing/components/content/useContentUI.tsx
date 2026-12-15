import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Content } from '@/features/marketing/types';
import { ContentForm } from '@/features/marketing/components/content/ContentForm';
import { ContentQuickView } from '@/features/marketing/components/content/ContentQuickView';

type Defaults = { date?: string; clientId?: string; planId?: string };

/** Opening content goes to its own page; `peek` shows a quick popup first. Adding and editing use the form dialog rendered via `node`. */
export const useContentUI = () => {
  const nav = useNavigate();
  const [form, setForm] = useState<{ edit?: Content; defaults?: Defaults } | null>(null);
  const [peekId, setPeekId] = useState<string | null>(null);
  const node = useMemo(
    () => (
      <>
        {form && <ContentForm edit={form.edit} defaults={form.defaults} onClose={() => setForm(null)} />}
        {peekId && <ContentQuickView contentId={peekId} onClose={() => setPeekId(null)} />}
      </>
    ),
    [form, peekId],
  );
  return {
    open: (id: string, tab?: 'stages' | 'publishing' | 'ads' | 'team') => nav('/marketing/content/' + id + (tab ? '?tab=' + tab : '')),
    /** Small popup with the key facts and a Detail view button (used by the calendar). */
    peek: (id: string) => setPeekId(id),
    add: (defaults?: Defaults) => setForm({ defaults }),
    edit: (c: Content) => setForm({ edit: c }),
    node,
  };
};
