/** What the Services page works out from the saved services. */
import { productCost } from "@/lib/products";
import { money } from "@/lib/renewals";
import { isFreeSubscription, pricingTier } from "@/lib/spend";
import type { Subscription, SubscriptionFormData } from "@/types/subscription";

export const NO_TAG = "No tag";

export interface ServiceFilters {
  q: string;
  tag: string;
  pricing: string;
  status: string;
}

export function matches(service: Subscription, { q, tag, pricing, status }: ServiceFilters): boolean {
  const { vendor, purpose, name, owner, ownerMobile, ownerEmail, responsiblePerson, plan, tags = [], products = [] } = service;
  const text = [vendor, purpose, name, owner, ownerMobile, ownerEmail, responsiblePerson, plan, ...tags, ...products.flatMap((p) => [p.name, p.purpose])].join("\n").toLowerCase();
  return (
    q.toLowerCase().split(/\s+/).every((word) => text.includes(word)) &&
    (!status || service.status === status) &&
    (!pricing || pricingTier(service) === pricing) &&
    (!tag || tags.includes(tag))
  );
}

/** What it costs, in words: an amount with how often, "Free" or "Freemium". */
export function price(service: Subscription): { amount: string; note: string } {
  const live = service.liveCost;
  const freemium = pricingTier(service) === "FREEMIUM";
  if (live) return { amount: money(live.amount, live.currency), note: live.error ? "May be out of date" : `So far this period${freemium ? ", freemium" : ""}` };
  if (freemium) return { amount: "Freemium", note: "" };
  if (isFreeSubscription(service)) return { amount: "Free", note: "" };
  return { amount: money(service.amount, service.currency), note: service.billingFrequency };
}

/** What one of its products has cost so far, or "" when that isn't known. */
export function productPrice(service: Subscription, product: string): string {
  const cost = productCost(service, product);
  return cost === null ? "" : cost > 0 ? money(cost, service.liveCost!.currency) : "No charge";
}

/** "" when it isn't written down. */
export function renews(service: Subscription): "Yes" | "No" | "Doesn't apply" | "" {
  const value = service.autoRenewal || (isFreeSubscription(service) ? "N/A" : "");
  return value && ({ On: "Yes", Off: "No", "N/A": "Doesn't apply" } as const)[value];
}

export type Pricing = "Paid" | "Freemium" | "Free";
export const pricingOf = (form: SubscriptionFormData): Pricing => (!form.isFree ? "Paid" : form.billingFrequency === "Freemium" ? "Freemium" : "Free");

/** The changes to a form when its pricing changes: what isn't billed has no amount or date. */
export function withPricing(form: SubscriptionFormData, next: Pricing): SubscriptionFormData {
  if (next === pricingOf(form)) return form;
  if (next === "Paid")
    return {
      ...form,
      isFree: false,
      amount: form.amount === "0.00" ? "" : form.amount,
      billingFrequency: "Monthly",
      autoRenewal: form.autoRenewal === "N/A" ? "On" : form.autoRenewal,
    };
  return { ...form, isFree: true, amount: "0.00", billingFrequency: next, nextBillingDate: "", autoRenewal: "N/A" };
}

export const EMPTY: SubscriptionFormData = {
  vendor: "",
  purpose: "",
  plan: "",
  isFree: false,
  amount: "",
  currency: "USD",
  billingFrequency: "Monthly",
  nextBillingDate: "",
  autoRenewal: "On",
  status: "Active",
  ownerEmail: "",
  billingEmail: "",
  responsiblePerson: "",
  tags: [],
  products: [],
  notificationRecipients: "",
  vendorUrl: "",
  notes: "",
};

export function toForm(s: Subscription): SubscriptionFormData {
  const isFree = Boolean(s.isFree || s.billingFrequency === "Free" || s.amount === "0" || s.amount === "0.00");
  const form = Object.fromEntries(Object.entries(EMPTY).map(([key, empty]) => [key, s[key as keyof Subscription] || empty])) as unknown as SubscriptionFormData;
  return {
    ...form,
    purpose: s.purpose || s.name || "",
    isFree,
    amount: isFree ? "0.00" : s.amount || "",
    billingFrequency: isFree ? (s.billingFrequency === "Freemium" ? "Freemium" : "Free") : s.billingFrequency || "Monthly",
  };
}

/** The form as it is sent. */
export function toSave(form: SubscriptionFormData): SubscriptionFormData {
  const amount = Number(form.amount);
  return {
    ...form,
    isFree: Boolean(form.isFree),
    amount: form.isFree ? "0.00" : Number.isNaN(amount) ? form.amount : amount.toFixed(2),
    name: form.vendor,
    vendor: form.vendor.trim(),
    purpose: form.purpose.trim(),
  };
}

/** Whether its date moves on by itself. The same rule as renews_automatically() in the backend's devportal/billing.py. */
export const renewsByItself = (form: SubscriptionFormData) =>
  !form.isFree &&
  (form.autoRenewal || "On") === "On" &&
  ["Active", "Trial"].includes(form.status) &&
  ["Weekly", "Monthly", "Quarterly", "Yearly", "Usage-based"].includes(form.billingFrequency);
