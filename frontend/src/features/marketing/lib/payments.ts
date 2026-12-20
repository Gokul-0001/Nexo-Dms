import type { AdsResults, Content, MarketingPlan, PaymentKind } from '../types';

/** Total received of one kind. */
export const paidOf = (p: MarketingPlan | undefined, kind: PaymentKind) =>
  (p?.payments ?? []).filter((x) => x.kind === kind).reduce((s, x) => s + (x.amount || 0), 0);

/** The advance is one payment of whatever the client actually paid. Work unlocks once it is recorded. */
export const advanceEntry = (p?: MarketingPlan) => p?.payments?.find((x) => x.kind === 'advance');
export const advanceReceived = (p?: MarketingPlan) => !p || !!advanceEntry(p);

/** Service fee: paid so far (advance + remaining payments) and what is still due. */
export const serviceFee = (p: MarketingPlan) => {
  const paid = paidOf(p, 'advance') + paidOf(p, 'balance');
  return { fee: p.totalCost || 0, paid, due: Math.max(0, (p.totalCost || 0) - paid) };
};

/** Every run of an ad, earlier runs first, then the current one (if ads are on and have an amount). */
export const adsRuns = (c: Content) => {
  const past = (c.ads.runs ?? []).map((r) => ({ ...r, current: false }));
  const cur =
    c.ads.enabled && (c.ads.amount || 0) > 0
      ? [
          {
            no: past.length + 1,
            amount: c.ads.amount,
            startAt: c.ads.startAt,
            endAt: c.ads.endAt,
            results: c.ads.results,
            current: true,
          },
        ]
      : [];
  return [...past, ...cur];
};

/** Ads money given to campaigns in this plan: every run of every content. Leave one content's current run out with `except`. */
export const adsUsed = (contents: Content[], planId: string, except?: string) =>
  contents
    .filter((c) => c.planId === planId)
    .reduce(
      (s, c) =>
        s + (c.ads.runs ?? []).reduce((t, r) => t + (r.amount || 0), 0) + (c.ads.enabled && c.id !== except ? c.ads.amount || 0 : 0),
      0,
    );

/** Ads money for a plan: what the client paid, what is given to campaigns, and what is left to use. */
export const adsBalance = (plan: MarketingPlan | undefined, contents: Content[], except?: string) => {
  const paid = paidOf(plan, 'ads');
  const used = plan ? adsUsed(contents, plan.id, except) : 0;
  return { paid, used, left: paid - used };
};

/** Results added up across every run of an ad. */
export const adsTotals = (c: Content) => {
  const all = [...(c.ads.runs ?? []).map((r) => r.results), c.ads.enabled ? c.ads.results : undefined].filter((r): r is AdsResults => !!r);
  const sum = (f: (r: AdsResults) => number | undefined) => all.reduce((s, r) => s + (f(r) ?? 0), 0);
  return {
    runs: adsRuns(c).length,
    amount: adsRuns(c).reduce((s, r) => s + (r.amount || 0), 0),
    spent: sum((r) => r.spend),
    leads: sum((r) => r.leadsCount),
    converted: sum((r) => r.convertedCount),
    reach: sum((r) => r.reach),
    clicks: sum((r) => r.clicks),
  };
};

/** Resize a screenshot so it stays small enough to store. Returns a JPEG data URL. */
export async function compressImage(file: File, max = 1000, quality = 0.7): Promise<string> {
  const url = await new Promise<string>((ok, bad) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => bad(new Error('Could not read the file'));
    r.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((ok, bad) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => bad(new Error('This file is not an image'));
    i.src = url;
  });
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * k);
  canvas.height = Math.round(img.height * k);
  const ctx = canvas.getContext('2d');
  if (!ctx) return url;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}
