export type BillingFrequency =
  | 'Monthly'
  | 'Quarterly'
  | 'Yearly'
  | 'Weekly'
  | 'One-time'
  | 'Usage-based'
  | 'Custom'
  | 'Free'
  | 'Freemium'; // free allowance, then charged by usage; saved with isFree: true

export type SubscriptionStatus =
  | 'Active'
  | 'Cancelled'
  | 'Paused'
  | 'Trial'
  | 'Pending Review';

export type AutoRenewal = 'On' | 'Off' | 'N/A';

export type ResponsiblePerson = 'Ravi' | 'Deva' | 'Vishnu' | '';

/** What a pay-as-you-go service has charged so far this billing period, from the vendor's API. */
export interface LiveCost {
  amount: string;
  currency: string;
  periodStart: string;   // YYYY-MM-DD, or '' when there was no usage
  fetchedAt: string;     // ISO time of the last successful refresh
  error: string;         // why the latest refresh failed, else ''
  services: { family: string; name: string; unit: string; quantity: number; cost: string }[];
}

export interface ServiceProduct {
  name: string;
  purpose: string;
}

export interface Subscription {
  id: string;
  vendor: string;        // Service name (Cloudflare, GitHub, etc.)
  purpose: string;       // What we use it for
  name?: string;         // Backward-compat alias for purpose
  plan?: string;         // Free, Pro, or actual plan name
  isFree?: boolean;
  amount: string;        // Decimal string, "0.00" for free
  currency: string;      // ISO 4217
  billingFrequency: BillingFrequency;
  nextBillingDate?: string;  // YYYY-MM-DD
  autoRenewal?: AutoRenewal;
  status: SubscriptionStatus;
  ownerEmail?: string;   // Travingat email that owns the account
  billingEmail?: string; // Email receiving invoices
  responsiblePerson?: ResponsiblePerson; // Ravi, Deva, or Vishnu
  notificationRecipients?: string; // Renewal reminder emails, comma separated
  // Legacy fields — kept for backward compat with stored data
  owner?: string;
  ownerMobile?: string;
  startDate?: string;
  endDate?: string;
  vendorUrl?: string;    // Dashboard URL
  notes?: string;
  tags?: string[];       // the first one is the group it is listed under
  products?: ServiceProduct[]; // what we use of a vendor that sells several things
  liveCost?: LiveCost | null; // read-only, Cloudflare only
  createdAt: string;
  updatedAt: string;
}

export type SubscriptionFormData = Omit<Subscription, 'id' | 'liveCost' | 'createdAt' | 'updatedAt'>;
