import { Subscription } from '@/types/subscription';

/**
 * What one product has cost so far this billing period, or null when the service has no
 * live cost. Matched on the vendor's product family: "R2" and "R2 storage" both find "R2".
 * A product the vendor bills nothing for is 0.
 */
export function productCost(s: Subscription, product: string): number | null {
  if (!s.liveCost) return null;
  const name = product.trim().toLowerCase();
  return s.liveCost.services
    .filter(({ family }) => {
      const f = family.toLowerCase();
      return f !== '' && (name === f || name.startsWith(`${f} `));
    })
    .reduce((total, { cost }) => total + Number(cost), 0);
}
