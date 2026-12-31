"use client";

import { Plus } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { ConfirmDialog, DetailNote, panelFooter, Select, SidePanel, TextArea, TextField } from "@/components/ui";
import { Button, Icon, IconButton, Spinner, Text } from "@/design-system";
import { subscriptionSchema } from "@/lib/validations/subscription";
import type { ServiceProduct, Subscription, SubscriptionFormData } from "@/types/subscription";
import { EMPTY, pricingOf, renewsByItself, toForm, toSave, withPricing, type Pricing } from "./services";
import { TagField } from "./TagField";
import { SaveError } from "./useServices";
import styles from "./services.module.css";

const same = (values: string[]) => values.map((value) => ({ value, label: value }));
const PRICING = [
  { value: "Paid", label: "Paid: a fixed or regular bill" },
  { value: "Freemium", label: "Freemium: free, then paid by usage" },
  { value: "Free", label: "Free: never billed" },
];
const FREQUENCIES = same(["Monthly", "Yearly", "Quarterly", "Weekly", "One-time", "Usage-based", "Custom"]);
export const STATUSES = same(["Active", "Trial", "Paused", "Cancelled", "Pending Review"]).map((o) => (o.value === "Pending Review" ? { ...o, label: "Needs review" } : o));
const RENEWALS = [...same(["On", "Off"]), { value: "N/A", label: "Doesn't apply" }];
const PEOPLE = [{ value: "", label: "Nobody yet" }, ...same(["Ravi", "Deva", "Vishnu"])];

type Errors = Record<string, string>;

function problems(form: SubscriptionFormData): Errors {
  const checked = subscriptionSchema.safeParse(form);
  const errors: Errors = {};
  for (const { path, message } of checked.success ? [] : checked.error.issues) errors[String(path[0] ?? "form")] ??= message;
  return errors;
}

/** Adds a service, or changes one. */
export function ServiceForm({
  service,
  tags,
  onSave,
  onClose,
}: {
  /** Left out for a new one. */
  service?: Subscription;
  /** The tags to offer. */
  tags: string[];
  onSave: (data: SubscriptionFormData, id?: string) => Promise<unknown>;
  onClose: () => void;
}) {
  const [before] = useState(() => (service ? toForm(service) : EMPTY));
  const [form, setForm] = useState(before);
  const [errors, setErrors] = useState<Errors>({});
  const [failed, setFailed] = useState("");
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const element = useRef<HTMLFormElement>(null);

  const set = (changes: Partial<SubscriptionFormData>) => {
    setForm((old) => ({ ...old, ...changes }));
    // What is being corrected is no longer marked as wrong.
    setErrors((old) => Object.fromEntries(Object.entries(old).filter(([field]) => !(field in changes))));
  };
  const text = (field: keyof SubscriptionFormData) => ({
    value: String(form[field] ?? ""),
    error: errors[field],
    disabled: saving,
    onChange: (e: { target: { value: string } }) => set({ [field]: e.target.value }),
  });
  const products = form.products ?? [];
  const setProduct = (at: number, changes: Partial<ServiceProduct>) => set({ products: products.map((product, i) => (i === at ? { ...product, ...changes } : product)) });

  const show = (found: Errors) => {
    setErrors(found);
    // After they are drawn: go to the first one.
    setTimeout(() => element.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFailed("");
    const found = problems(form);
    if (Object.keys(found).length) return show(found);
    setSaving(true);
    try {
      await onSave(toSave(form), service?.id);
      onClose();
    } catch (error) {
      setFailed(error instanceof Error ? error.message : "It couldn't be saved. Try again.");
      setSaving(false);
      if (error instanceof SaveError) show(error.fields);
    }
  };
  const close = () => {
    if (saving) return;
    if (JSON.stringify(form) === JSON.stringify(before)) onClose();
    else setLeaving(true);
  };

  const wrong = Object.keys(errors).length;
  const notice = failed ? { text: failed, error: true } : wrong ? { text: wrong === 1 ? "One field needs a change." : `${wrong} fields need a change.`, error: true } : null;

  return (
    <SidePanel
      open
      onClose={close}
      title={service ? `Edit ${service.vendor}` : "Add a service"}
      description={service ? undefined : "Only the name, what it is for and, when it is paid, the amount and date are needed."}
      footer={panelFooter(
        notice,
        <>
          <Button label="Cancel" variant="secondary" size="md" grow disabled={saving} onPress={close} />
          <Button
            label={saving ? "Saving…" : service ? "Save changes" : "Add service"}
            size="md"
            grow
            disabled={saving}
            iconStart={saving ? <Spinner size={16} /> : undefined}
            onPress={() => element.current?.requestSubmit()}
          />
        </>,
      )}
    >
      <form ref={element} onSubmit={submit} noValidate className={styles.form}>
        <TextField label="Service name" placeholder="Cloudflare" {...text("vendor")} />
        <TextField label="What it is for" placeholder="CDN, storage and access" {...text("purpose")} />
        <div className={styles.pair}>
          <TextField label="Plan" optional placeholder="Pro" {...text("plan")} />
          <Select label="Status" options={STATUSES} {...text("status")} />
        </div>
        <TagField value={form.tags ?? []} onChange={(next) => set({ tags: next })} suggestions={tags} error={errors.tags} disabled={saving} />

        <fieldset className={styles.fieldset}>
          <legend>
            <Text as="span" variant="text-md" weight="semibold">
              Billing
            </Text>
          </legend>
          <Select
            label="Pricing"
            options={PRICING}
            value={pricingOf(form)}
            disabled={saving}
            onChange={(e) => {
              setForm(withPricing(form, e.target.value as Pricing));
              // Only these two are asked for differently now.
              setErrors((old) => Object.fromEntries(Object.entries(old).filter(([field]) => field !== "amount" && field !== "nextBillingDate")));
            }}
          />
          {!form.isFree && (
            <>
              <div className={styles.pair}>
                <TextField label="Amount" inputMode="decimal" placeholder="25.00" {...text("amount")} />
                <Select label="Currency" options={same(["USD", "INR"])} {...text("currency")} />
              </div>
              <div className={styles.pair}>
                <Select label="Paid" options={FREQUENCIES} {...text("billingFrequency")} />
                <Select label="Renews by itself" options={RENEWALS} {...text("autoRenewal")} />
              </div>
            </>
          )}
          <TextField
            label={form.isFree ? "Date to check it" : "Next billing date"}
            optional={form.isFree}
            type="date"
            hint={renewsByItself(form) ? "Moves to the next period by itself when it has passed." : undefined}
            {...text("nextBillingDate")}
          />
          {!form.isFree && (
            <TextField
              label="Send reminders to"
              optional
              placeholder="name@travingat.com, other@travingat.com"
              hint="Sent 7 days and 1 day before the date (1 day for weekly). Deva, Ravi and Vishnu always get them. When this is empty, the account and billing emails get them too."
              {...text("notificationRecipients")}
            />
          )}
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend>
            <Text as="span" variant="text-md" weight="semibold">
              Account
            </Text>
          </legend>
          <Select label="Person responsible" options={PEOPLE} {...text("responsiblePerson")} />
          <TextField label="Account email" optional type="email" placeholder="The address that owns the account" {...text("ownerEmail")} />
          <TextField label="Billing email" optional type="email" placeholder="The address that gets the invoices" {...text("billingEmail")} />
          <TextField label="Dashboard address" optional type="url" placeholder="https://dash.cloudflare.com" {...text("vendorUrl")} />
        </fieldset>

        <fieldset className={styles.fieldset}>
          <legend>
            <Text as="span" variant="text-md" weight="semibold">
              Products we use
            </Text>
          </legend>
          <DetailNote>For a company with several products on one bill, such as R2 and Workers at Cloudflare.</DetailNote>
          {products.map((product, i) => (
            <div key={i} className={styles.product}>
              <TextField label={`Product ${i + 1}`} labelHidden placeholder="R2" maxLength={60} value={product.name} disabled={saving} onChange={(e) => setProduct(i, { name: e.target.value })} />
              <TextField
                label={`What product ${i + 1} is for`}
                labelHidden
                placeholder="What it is for"
                maxLength={160}
                value={product.purpose}
                disabled={saving}
                onChange={(e) => setProduct(i, { purpose: e.target.value })}
              />
              <IconButton label={`Remove ${product.name || `product ${i + 1}`}`} size="sm" variant="ghost" icon={<Icon name="close" size={18} />} disabled={saving} onPress={() => set({ products: products.filter((_, other) => other !== i) })} />
            </div>
          ))}
          {errors.products && (
            <div role="alert">
              <Text variant="text-xs" color="color-danger-300">
                {errors.products}
              </Text>
            </div>
          )}
          <div>
            <Button label="Add a product" size="sm" variant="secondary" iconStart={<Plus size={16} />} disabled={saving} onPress={() => set({ products: [...products, { name: "", purpose: "" }] })} />
          </div>
        </fieldset>

        <TextArea label="Notes" optional rows={3} hint="Never write passwords, API keys or card numbers here." {...text("notes")} />
        {/* So Enter in a field sends the form: the real button is outside it. */}
        <input type="submit" hidden />
      </form>
      <ConfirmDialog open={leaving} onClose={() => setLeaving(false)} title="Close without saving?" confirmLabel="Discard changes" busyLabel="Closing…" destructive onConfirm={async () => onClose()}>
        What you changed here is not saved yet.
      </ConfirmDialog>
    </SidePanel>
  );
}
