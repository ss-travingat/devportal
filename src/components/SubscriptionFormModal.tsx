'use client';

import React, { useState, useRef, useEffect } from 'react';
import { X, ShieldAlert, Plus } from 'lucide-react';
import { Subscription, SubscriptionFormData, BillingFrequency, SubscriptionStatus, AutoRenewal, ResponsiblePerson, ServiceProduct } from '@/types/subscription';
import TagInput from '@/components/TagInput';
import { subscriptionSchema } from '@/lib/validations/subscription';

interface SubscriptionFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: SubscriptionFormData, editId?: string) => Promise<void> | void;
  subscriptionToEdit?: Subscription | null;
  tagSuggestions: string[];
}

const FREQUENCY_OPTIONS: BillingFrequency[] = ['Monthly', 'Yearly', 'Quarterly', 'Weekly', 'One-time', 'Usage-based', 'Custom'];
const STATUS_OPTIONS: SubscriptionStatus[] = ['Active', 'Trial', 'Paused', 'Cancelled', 'Pending Review'];
const AUTO_RENEWAL_OPTIONS: AutoRenewal[] = ['On', 'Off', 'N/A'];
const RESPONSIBLE_OPTIONS: ResponsiblePerson[] = ['', 'Ravi', 'Deva', 'Vishnu'];
const CURRENCY_OPTIONS = ['USD', 'INR'];

function emptyForm(): SubscriptionFormData {
  return {
    vendor: '', purpose: '', plan: '',
    isFree: false, amount: '', currency: 'USD',
    billingFrequency: 'Monthly', nextBillingDate: '',
    autoRenewal: 'On', status: 'Active',
    ownerEmail: '', billingEmail: '', responsiblePerson: '',
    tags: [], products: [], notificationRecipients: '', vendorUrl: '', notes: '',
  };
}

function fromSubscription(s: Subscription): SubscriptionFormData {
  const isFree = Boolean(s.isFree || s.billingFrequency === 'Free' || s.amount === '0' || s.amount === '0.00');
  return {
    vendor: s.vendor || '',
    purpose: s.purpose || s.name || '',
    name: s.purpose || s.name || '',
    plan: s.plan || '',
    isFree,
    amount: isFree ? '0.00' : (s.amount || ''),
    currency: s.currency || 'USD',
    billingFrequency: isFree ? (s.billingFrequency === 'Freemium' ? 'Freemium' : 'Free') : s.billingFrequency || 'Monthly',
    nextBillingDate: s.nextBillingDate || '',
    autoRenewal: s.autoRenewal || 'On',
    status: s.status || 'Active',
    ownerEmail: s.ownerEmail || '',
    billingEmail: s.billingEmail || '',
    responsiblePerson: (s.responsiblePerson || '') as ResponsiblePerson,
    tags: s.tags ?? [],
    products: s.products ?? [],
    notificationRecipients: s.notificationRecipients || '',
    vendorUrl: s.vendorUrl || '',
    notes: s.notes || '',
  };
}

const inputCls = (err?: string) =>
  `w-full px-3 py-2 bg-zinc-950 border ${err ? 'border-red-500/60' : 'border-zinc-800'} rounded-lg text-[13px] text-white placeholder-white/20 focus:outline-none focus:border-zinc-600 focus:ring-1 focus:ring-zinc-700/50 transition-colors`;

const selectCls = `w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-lg text-[13px] text-white focus:outline-none focus:border-zinc-600 focus:ring-1 focus:ring-zinc-700/50 transition-colors`;

function Label({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <label className="block text-[11px] font-semibold text-white/50 uppercase tracking-[0.08em] mb-1.5">
      {children}{required && <span className="text-red-400/70 ml-0.5">*</span>}
    </label>
  );
}

function FieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="text-[11px] text-red-400 mt-1">{msg}</p>;
}

export default function SubscriptionFormModal({ isOpen, onClose, onSave, subscriptionToEdit, tagSuggestions }: SubscriptionFormModalProps) {
  const [form, setForm] = useState<SubscriptionFormData>(() =>
    subscriptionToEdit ? fromSubscription(subscriptionToEdit) : emptyForm()
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setForm(subscriptionToEdit ? fromSubscription(subscriptionToEdit) : emptyForm());
    setErrors({});
  }, [isOpen, subscriptionToEdit]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !submitting) onClose(); };
    if (isOpen) { window.addEventListener('keydown', onKey); document.body.style.overflow = 'hidden'; }
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = 'unset'; };
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const set = (patch: Partial<SubscriptionFormData>) => setForm((prev) => ({ ...prev, ...patch }));

  const validate = () => {
    const result = subscriptionSchema.safeParse(form);
    if (!result.success) {
      const errs: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const k = issue.path[0]?.toString() || 'form';
        if (!errs[k]) errs[k] = issue.message;
      }
      setErrors(errs);
      bodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return false;
    }
    setErrors({});
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    const isFree = Boolean(form.isFree);
    const num = Number(form.amount);
    const data: SubscriptionFormData = {
      ...form,
      isFree,
      amount: isFree ? '0.00' : (isNaN(num) ? form.amount : num.toFixed(2)),
      billingFrequency: form.billingFrequency,
      name: form.vendor,
      purpose: form.purpose.trim(),
      vendor: form.vendor.trim(),
    };
    try {
      setSubmitting(true);
      await onSave(data, subscriptionToEdit?.id);
      onClose();
    } catch (err) {
      console.error('Error saving subscription:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const products = form.products ?? [];
  const setProduct = (index: number, patch: Partial<ServiceProduct>) =>
    set({ products: products.map((p, i) => (i === index ? { ...p, ...patch } : p)) });

  const pricing = !form.isFree ? 'Paid' : form.billingFrequency === 'Freemium' ? 'Freemium' : 'Free';

  const setPricing = (next: 'Paid' | 'Freemium' | 'Free') => {
    if (next === pricing) return;
    if (next === 'Paid') {
      set({
        isFree: false,
        amount: form.amount === '0.00' ? '' : form.amount,
        billingFrequency: 'Monthly',
        autoRenewal: form.autoRenewal === 'N/A' ? 'On' : form.autoRenewal,
      });
      return;
    }
    set({ isFree: true, amount: '0.00', billingFrequency: next, nextBillingDate: '', autoRenewal: 'N/A' });
    setErrors((prev) => { const c = { ...prev }; delete c.amount; delete c.nextBillingDate; return c; });
  };

  // Same rule as renews_automatically() in the backend's devportal/billing.py
  const renewsAutomatically =
    !form.isFree &&
    (form.autoRenewal || 'On') === 'On' &&
    (form.status === 'Active' || form.status === 'Trial') &&
    ['Weekly', 'Monthly', 'Quarterly', 'Yearly', 'Usage-based'].includes(form.billingFrequency);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget && !submitting) onClose(); }}
    >
      <div
        className="relative w-full max-w-2xl max-h-[92vh] bg-[#111111] border border-zinc-800/80 rounded-xl shadow-2xl flex flex-col overflow-hidden"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800/60 shrink-0">
          <div>
            <h2 className="text-[15px] font-semibold text-white">
              {subscriptionToEdit ? 'Edit Service' : 'Add Service'}
            </h2>
            <p className="text-[11px] text-white/40 mt-0.5">
              {subscriptionToEdit ? subscriptionToEdit.vendor : 'Fill in what you know — everything except service name and purpose is optional'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-white/40 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div ref={bodyRef} className="px-6 py-5 space-y-5 overflow-y-auto flex-1">

            {/* Row 1: Service name + Purpose */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label required>Service name</Label>
                <input
                  type="text"
                  placeholder="Cloudflare, GitHub, Claude…"
                  value={form.vendor}
                  onChange={(e) => set({ vendor: e.target.value })}
                  className={inputCls(errors.vendor)}
                  autoFocus
                />
                <FieldError msg={errors.vendor} />
              </div>
              <div>
                <Label required>Purpose</Label>
                <input
                  type="text"
                  placeholder="What we use it for"
                  value={form.purpose}
                  onChange={(e) => set({ purpose: e.target.value })}
                  className={inputCls(errors.purpose)}
                />
                <FieldError msg={errors.purpose} />
              </div>
            </div>

            {/* Row 2: Plan + Status */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Plan</Label>
                <input
                  type="text"
                  placeholder="Free, Pro, or the actual plan name"
                  value={form.plan || ''}
                  onChange={(e) => set({ plan: e.target.value })}
                  className={inputCls()}
                />
              </div>
              <div>
                <Label required>Status</Label>
                <select value={form.status} onChange={(e) => set({ status: e.target.value as SubscriptionStatus })} className={selectCls}>
                  {STATUS_OPTIONS.map((s) => <option key={s} value={s} className="bg-zinc-900">{s}</option>)}
                </select>
              </div>
            </div>

            {/* Tags */}
            <div>
              <Label>Tags</Label>
              <TagInput value={form.tags ?? []} onChange={(tags) => set({ tags })} suggestions={tagSuggestions} />
              <FieldError msg={errors.tags} />
              <p className="text-[11px] text-white/40 mt-1.5">The service is listed under its first tag. You can filter by any of them.</p>
            </div>

            {/* Products used */}
            <div>
              <Label>Products used</Label>
              <div className="space-y-2">
                {products.map((p, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input
                      type="text"
                      aria-label={`Product ${i + 1} name`}
                      placeholder="R2"
                      maxLength={60}
                      value={p.name}
                      onChange={(e) => setProduct(i, { name: e.target.value })}
                      className={`${inputCls()} max-w-[36%]`}
                    />
                    <input
                      type="text"
                      aria-label={`Product ${i + 1} purpose`}
                      placeholder="What we use it for"
                      maxLength={160}
                      value={p.purpose}
                      onChange={(e) => setProduct(i, { purpose: e.target.value })}
                      className={inputCls()}
                    />
                    <button
                      type="button"
                      onClick={() => set({ products: products.filter((_, j) => j !== i) })}
                      className="p-1.5 text-white/40 hover:text-white shrink-0"
                      aria-label={`Remove product ${p.name || i + 1}`}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => set({ products: [...products, { name: '', purpose: '' }] })}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-zinc-800 rounded-lg text-[12px] text-white/60 hover:text-white hover:border-zinc-600 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add product
                </button>
              </div>
              <FieldError msg={errors.products} />
              <p className="text-[11px] text-white/40 mt-1.5">For a vendor with several products on one bill, like Cloudflare. They are listed under the service.</p>
            </div>

            {/* Pricing type */}
            <div>
              <Label required>Pricing</Label>
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="Pricing">
                {([
                  ['Paid', 'Fixed or regular bill'],
                  ['Freemium', 'Free allowance, then pay by usage'],
                  ['Free', 'Never billed'],
                ] as const).map(([value, hint]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={pricing === value}
                    onClick={() => setPricing(value)}
                    className={`p-3 text-left border rounded-lg transition-colors ${
                      pricing === value ? 'bg-zinc-800 border-zinc-500' : 'bg-zinc-900/50 border-zinc-800/60 hover:border-zinc-700'
                    }`}
                  >
                    <span className="block text-[13px] font-medium text-white">{value}</span>
                    <span className="block text-[11px] text-white/40">{hint}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Row 3: Amount + Currency + Billing frequency */}
            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label required={!form.isFree}>Amount</Label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-white/30 text-[13px] font-medium">
                    {form.currency === 'INR' ? '₹' : '$'}
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder={form.isFree ? '0.00' : 'Amount'}
                    value={form.isFree ? '0.00' : form.amount}
                    disabled={Boolean(form.isFree)}
                    onChange={(e) => set({ amount: e.target.value })}
                    className={`${inputCls(errors.amount)} pl-9 ${form.isFree ? 'opacity-50 cursor-not-allowed' : ''}`}
                  />
                </div>
                <FieldError msg={errors.amount} />
              </div>
              <div>
                <Label required>Currency</Label>
                <select value={form.currency} onChange={(e) => set({ currency: e.target.value })} className={selectCls}>
                  {CURRENCY_OPTIONS.map((c) => <option key={c} value={c} className="bg-zinc-900">{c}</option>)}
                </select>
              </div>
              <div>
                <Label required>Billing frequency</Label>
                <select
                  value={form.billingFrequency}
                  disabled={Boolean(form.isFree)}
                  onChange={(e) => set({ billingFrequency: e.target.value as BillingFrequency })}
                  className={`${selectCls} ${form.isFree ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  {(form.isFree ? [form.billingFrequency] : FREQUENCY_OPTIONS).map((f) => <option key={f} value={f} className="bg-zinc-900">{f}</option>)}
                </select>
              </div>
            </div>

            {/* Row 4: Next billing date + Auto-renewal */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label required={!form.isFree}>Next billing / renewal date</Label>
                <input
                  type="date"
                  value={form.nextBillingDate || ''}
                  onChange={(e) => set({ nextBillingDate: e.target.value })}
                  className={inputCls(errors.nextBillingDate)}
                />
                <FieldError msg={errors.nextBillingDate} />
                {renewsAutomatically && (
                  <p className="text-[11px] text-white/40 mt-1">Moves to the next cycle by itself once it passes.</p>
                )}
              </div>
              <div>
                <Label>Auto-renewal</Label>
                <select value={form.autoRenewal || 'On'} onChange={(e) => set({ autoRenewal: e.target.value as AutoRenewal })} className={selectCls}>
                  {AUTO_RENEWAL_OPTIONS.map((a) => <option key={a} value={a} className="bg-zinc-900">{a}</option>)}
                </select>
              </div>
            </div>

            {/* Row 5: Account email + Billing email */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Account / owner email</Label>
                <input
                  type="email"
                  placeholder="Travingat email that owns the account"
                  value={form.ownerEmail || ''}
                  onChange={(e) => set({ ownerEmail: e.target.value })}
                  className={inputCls(errors.ownerEmail)}
                />
                <FieldError msg={errors.ownerEmail} />
              </div>
              <div>
                <Label>Billing email</Label>
                <input
                  type="email"
                  placeholder="Email receiving invoices"
                  value={form.billingEmail || ''}
                  onChange={(e) => set({ billingEmail: e.target.value })}
                  className={inputCls(errors.billingEmail)}
                />
                <FieldError msg={errors.billingEmail} />
              </div>
            </div>

            {/* Row 6: Responsible person + Dashboard URL */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Responsible person</Label>
                <select value={form.responsiblePerson || ''} onChange={(e) => set({ responsiblePerson: e.target.value as ResponsiblePerson })} className={selectCls}>
                  {RESPONSIBLE_OPTIONS.map((p) => (
                    <option key={p} value={p} className="bg-zinc-900">{p || '— Select person —'}</option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Dashboard URL</Label>
                <input
                  type="url"
                  placeholder="https://dashboard.vendor.com"
                  value={form.vendorUrl || ''}
                  onChange={(e) => set({ vendorUrl: e.target.value })}
                  className={inputCls(errors.vendorUrl)}
                />
                <FieldError msg={errors.vendorUrl} />
              </div>
            </div>

            {/* Renewal reminders */}
            {!form.isFree && (
              <div>
                <Label>Also send renewal reminders to</Label>
                <input
                  type="text"
                  placeholder="name@travingat.com, other@travingat.com"
                  value={form.notificationRecipients || ''}
                  onChange={(e) => set({ notificationRecipients: e.target.value })}
                  className={inputCls(errors.notificationRecipients)}
                />
                <FieldError msg={errors.notificationRecipients} />
                <p className="text-[11px] text-white/40 mt-1">
                  Emailed 7 days and 1 day before the date (weekly: 1 day). Deva, Ravi and Vishnu always get them. Left empty, the account and billing emails get them too.
                </p>
              </div>
            )}

            {/* Notes */}
            <div>
              <Label>Notes</Label>
              <textarea
                rows={3}
                placeholder="Pending account transfer, limits, or other details…"
                value={form.notes || ''}
                onChange={(e) => set({ notes: e.target.value })}
                className={inputCls()}
              />
            </div>

            {/* Security warning */}
            <div className="flex items-start gap-2 px-3 py-2.5 bg-amber-500/5 border border-amber-500/20 rounded-lg text-[11px] text-amber-200/80">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
              <span>Plain text only — do not enter passwords, API keys, or card numbers.</span>
            </div>

          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-zinc-800/60 bg-[#111111] shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-[13px] font-medium text-white/60 bg-zinc-800/60 hover:bg-zinc-800 hover:text-white rounded-lg transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-[13px] font-semibold text-zinc-950 bg-white hover:bg-zinc-100 rounded-lg transition-colors disabled:opacity-50"
            >
              {submitting ? 'Saving…' : subscriptionToEdit ? 'Save changes' : 'Add service'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
