import { Subscription } from '@/types/subscription';

export function isFreeSubscription(s: Subscription): boolean {
  if (s.liveCost) return Number(s.liveCost.amount) === 0;
  return Boolean(s.isFree || s.billingFrequency === 'Free' || Number(s.amount) === 0);
}

export type PricingTier = 'PAID' | 'FREEMIUM' | 'FREE';

export function pricingTier(s: Subscription): PricingTier {
  if (s.billingFrequency === 'Freemium') return 'FREEMIUM';
  return isFreeSubscription(s) ? 'FREE' : 'PAID';
}

/** Active subscriptions that actually cost money. */
export function paidActiveSubscriptions(subs: Subscription[]): Subscription[] {
  return subs.filter((s) => s.status === 'Active' && !isFreeSubscription(s));
}

function toUSD(amount: number, currency: string, usdToInr: number | null): number | null {
  if (currency === 'USD') return amount;
  if (currency === 'INR') return usdToInr ? amount / usdToInr : null;
  return null; // unknown currency: cannot convert honestly
}

function monthlyFactor(freq: Subscription['billingFrequency']): number {
  switch (freq) {
    case 'Monthly': return 1;
    case 'Quarterly': return 1 / 3;
    case 'Yearly': return 1 / 12;
    case 'Weekly': return 4.33;
    case 'One-time':
    case 'Free':
    case 'Freemium': return 0;
    default: return 1;
  }
}

/**
 * Estimated monthly spend in USD across active paid subscriptions.
 * Returns null when it cannot be computed truthfully (a needed FX rate or
 * currency is unavailable), so callers can show "—" instead of a wrong number.
 */
export function estimatedMonthlyUSD(subs: Subscription[], usdToInr: number | null): number | null {
  let total = 0;
  for (const s of paidActiveSubscriptions(subs)) {
    // Pay-as-you-go: what this billing period has cost so far, not a forecast.
    const { amount, currency } = s.liveCost ?? s;
    const usd = toUSD(parseFloat(amount) || 0, currency, usdToInr);
    if (usd === null) return null;
    total += usd * (s.liveCost ? 1 : monthlyFactor(s.billingFrequency));
  }
  return total;
}
