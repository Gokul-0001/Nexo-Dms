import { Field, FormRow, Input, Textarea } from '@/shared/ui';
import { suggestShortCode, type ClientDraft } from '../lib/clientForm';
import { ServicePicker } from './ServicePicker';
import { SocialsEditor } from './Socials';

const Section = ({ title, children }: { title: string; children?: React.ReactNode }) => (
  <div className="mt-5 mb-1 border-b border-border pb-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
    {title}
    {children}
  </div>
);

/** The client form, used for both "Add client" and the General tab. `code` is the read-only Client ID (empty for a new client). */
export function ClientFields({ v, set, code }: { v: ClientDraft; set: (v: ClientDraft) => void; code?: string }) {
  const text = (
    k: 'contactName' | 'phone' | 'email' | 'teamContactName' | 'teamContactPhone' | 'address',
    label: string,
    type = 'text',
    placeholder = '',
  ) => (
    <Field label={label}>
      <Input type={type} placeholder={placeholder} value={v[k]} onChange={(e) => set({ ...v, [k]: e.target.value })} />
    </Field>
  );
  const onBusiness = (name: string) => {
    // keep the short code in step with the name until the user edits it themselves
    const follow = v.shortCode === '' || v.shortCode === suggestShortCode(v.businessName);
    set({ ...v, businessName: name, shortCode: follow ? suggestShortCode(name) : v.shortCode });
  };
  return (
    <>
      <div className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2.5 text-sm">
        <span className="text-muted-foreground">Client ID</span>
        <b className="font-mono text-primary">{code ?? 'Auto-generated when saved'}</b>
        {code === undefined && <span className="text-xs text-muted-foreground">(you don&apos;t need to enter it)</span>}
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-[140px_1fr_1fr]">
        <Field label="Short code">
          <Input
            value={v.shortCode}
            maxLength={8}
            className="uppercase"
            onChange={(e) => set({ ...v, shortCode: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })}
          />
        </Field>
        <Field label="Business name">
          <Input value={v.businessName} onChange={(e) => onBusiness(e.target.value)} />
        </Field>
        {text('contactName', 'Client name')}
      </div>
      <FormRow>
        {text('phone', 'Client contact number', 'tel')}
        {text('email', 'Client email', 'email')}
      </FormRow>

      <Section title="Client's team contact (optional)" />
      <FormRow>
        {text('teamContactName', 'Contact name')}
        {text('teamContactPhone', 'Contact number', 'tel')}
      </FormRow>

      <Section title="Services" />
      <div className="mt-2.5">
        <ServicePicker value={v.services} onChange={(services) => set({ ...v, services })} />
      </div>

      {v.services.includes('marketing') && (
        <>
          <Section title="Social media handles" />
          <SocialsEditor value={v.socials ?? []} onChange={(socials) => set({ ...v, socials })} />
        </>
      )}

      {text('address', 'Address')}
      <Field label="Notes">
        <Textarea rows={3} value={v.notes} onChange={(e) => set({ ...v, notes: e.target.value })} />
      </Field>
    </>
  );
}
