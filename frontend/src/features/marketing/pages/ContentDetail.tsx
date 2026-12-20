import { postingStatus } from '@/features/marketing/lib/content';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Pencil, Trash2 } from 'lucide-react';
import { api } from '@/shared/api/index';
import { useAll } from '@/shared/hooks/useAll';
import { useAuth } from '@/shared/hooks/auth';
import { useToast } from '@/shared/hooks/toast';
import { fmtTime } from '@/shared/lib/dates';
import { Avatar, Badge, Button, Card, DetailGrid, Empty, Switch, Tabs, Tag, useConfirm } from '@/shared/ui';
import { AdsTab } from '../components/content/AdsTab';
import { AdsSetupModal } from '../components/content/AdsMoney';
import { PublishTab } from '../components/content/PublishTab';
import { StagesTab } from '../components/content/StagesTab';
import { TeamTab } from '../components/content/TeamTab';
import { TeamManageModal } from '../components/content/TeamManageModal';
import { useContentUI } from '../components/content/useContentUI';
import { FORMAT_LABEL } from '../lib/content';
import { currentStage, isDelayed } from '../lib/delay';

type TabKey = 'stages' | 'publishing' | 'ads' | 'team';

/** One content item on its own page: stages, publishing, Meta Ads and the team. */
export function ContentDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { contents, clients, plans, members, roles, loaded } = useAll();
  const { can } = useAuth();
  const toast = useToast();
  const confirm = useConfirm();
  const ui = useContentUI();
  const [sp] = useSearchParams();
  const [teamOpen, setTeamOpen] = useState(false);
  const [adsSetup, setAdsSetup] = useState(false);
  const [tab, setTab] = useState<TabKey>((sp.get('tab') as TabKey) || 'stages');
  const c = contents.find((x) => x.id === id);

  if (!loaded) return null;
  if (!c)
    return (
      <Empty>
        Content not found.{' '}
        <Link className="text-primary" to="/marketing/content">
          Back to content
        </Link>
      </Empty>
    );
  const client = clients.find((x) => x.id === c.clientId);
  const plan = plans.find((x) => x.id === c.planId);
  const manager = members.find((m) => m.id === c.managerId);
  const edit = can('content', 'edit');
  const stage = currentStage(c);
  const pub = new Date(c.publish.scheduledAt);
  // Turning ads on asks for the amount (within the ads money paid); turning off is immediate.
  const toggleAds = async (on: boolean) => {
    if (on) return setAdsSetup(true);
    try {
      await api.saveContent({ ...c, ads: { ...c.ads, enabled: false } });
      toast('Meta Ads turned off');
    } catch (e) {
      toast((e as Error).message, true);
    }
  };

  return (
    <div>
      <Card>
        <div className="flex flex-wrap items-stretch justify-between gap-5">
          <div className="flex min-w-0 flex-wrap items-stretch gap-5">
            <div className="grid min-w-[150px] place-items-center rounded-2xl bg-primary/10 px-6 py-4 text-center ring-1 ring-primary/30">
              <div className="text-xs font-semibold tracking-wider text-primary uppercase">
                {pub.toLocaleDateString('en-IN', { weekday: 'long' })}
              </div>
              <div className="text-4xl leading-tight font-extrabold">{pub.getDate()}</div>
              <div className="text-sm font-semibold">{pub.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</div>
              <div className="mt-1.5 rounded-full bg-primary px-3 py-0.5 text-base font-bold text-white">
                {fmtTime(c.publish.scheduledAt)}
              </div>
            </div>
            <div className="min-w-0 self-center">
              <div className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">Publish date & time</div>
              <div className="mt-1 flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold">{c.name}</h1>
                <Tag s="Planned">{FORMAT_LABEL[c.format]}</Tag>
                {c.generalPost && <Badge tone="muted">General Post</Badge>}
                <Tag s={postingStatus(c)} />
                {isDelayed(c) && c.publish.status !== 'Posted' && <Badge tone="danger">Delayed</Badge>}
              </div>
              <div className="mt-1 text-muted-foreground">
                <b className="text-foreground">{c.code}</b> · {c.contentType} · {client?.businessName}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 self-start">
            <label className="flex items-center gap-2.5 rounded-xl border border-border bg-muted px-3.5 py-2 font-semibold">
              Meta Ads
              <Switch on={c.ads.enabled} disabled={!edit} onChange={toggleAds} />
            </label>
            {edit && (
              <Button onClick={() => ui.edit(c)}>
                <Pencil className="size-4" />
                Edit details
              </Button>
            )}
            {can('content', 'delete') && (
              <Button
                variant="danger"
                onClick={() =>
                  confirm.ask(`Delete "${c.name}"? This removes its stages, publishing and ads data.`, async () => {
                    await api.deleteContent(c.id);
                    toast('Content deleted');
                    nav('/marketing/content');
                  })
                }
              >
                <Trash2 className="size-4" />
                Delete
              </Button>
            )}
          </div>
        </div>
        <DetailGrid
          className="mt-5 border-t border-border pt-4 xl:grid-cols-4"
          items={[
            {
              label: 'Content manager',
              value: manager ? (
                <span className="flex items-center gap-2">
                  <Avatar name={manager.name} sm />
                  {manager.name}
                </span>
              ) : undefined,
            },
            {
              label: 'Client',
              value: client && (
                <Link className="hover:text-primary" to={'/clients/' + client.id}>
                  {client.businessName}
                </Link>
              ),
            },
            {
              label: 'Marketing plan',
              value: plan && (
                <Link className="hover:text-primary" to={'/marketing/plans/' + plan.id}>
                  {plan.type} plan
                </Link>
              ),
            },
            { label: 'Current stage', value: stage.name },
          ]}
        />
      </Card>

      <Tabs
        tabs={[
          ['stages', 'Stages'],
          ['publishing', 'Publishing'],
          ['ads', c.ads.enabled ? 'Meta Ads details' : 'Meta Ads (off)'],
          ['team', 'Team'],
        ]}
        value={tab}
        onChange={setTab}
      />
      <Card>
        {tab === 'stages' && (
          <StagesTab
            c={c}
            plan={plan}
            client={client}
            members={members}
            roles={roles}
            all={contents}
            edit={edit}
            onOpenPublishing={() => setTab('publishing')}
            onOpenTeam={() => {
              setTab('team');
              setTeamOpen(true);
            }}
          />
        )}
        {tab === 'publishing' && <PublishTab c={c} plan={plan} edit={edit} />}
        {tab === 'ads' && <AdsTab c={c} edit={edit} plan={plan} contents={contents} />}
        {tab === 'team' && <TeamTab c={c} members={members} roles={roles} edit={edit} onManage={() => setTeamOpen(true)} />}
      </Card>
      {adsSetup && <AdsSetupModal c={c} plan={plan} contents={contents} onClose={() => setAdsSetup(false)} onDone={() => setTab('ads')} />}
      {teamOpen && <TeamManageModal c={c} members={members} roles={roles} onClose={() => setTeamOpen(false)} />}
      {ui.node}
      {confirm.node}
    </div>
  );
}
