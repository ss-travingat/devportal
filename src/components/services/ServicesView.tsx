"use client";

import { ChevronDown, ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorState,
  FilterTabs,
  LoadingState,
  Menu,
  Page,
  PageHeader,
  SearchField,
  Select,
  serviceStatus,
  StatusTag,
  Switch,
  Totals,
  useToast,
  type Column,
} from "@/components/ui";
import { dateOnly } from "@/components/ui/dateTime";
import { Button, Text, TextLink } from "@/design-system";
import { money } from "@/lib/renewals";
import { estimatedMonthlyUSD, pricingTier } from "@/lib/spend";
import { groupByTag, suggestedTags, tagsInUse } from "@/lib/tags";
import { useAddress, useSearchText } from "@/lib/use-address";
import type { Subscription } from "@/types/subscription";
import { ServiceDetails } from "./ServiceDetails";
import { ServiceForm, STATUSES } from "./ServiceForm";
import { matches, NO_TAG, price, renews } from "./services";
import { useClosedGroups } from "./useClosedGroups";
import { useServices } from "./useServices";
import styles from "./services.module.css";

const PRICES = [
  { value: "", label: "All prices" },
  { value: "PAID", label: "Paid" },
  { value: "FREEMIUM", label: "Freemium" },
  { value: "FREE", label: "Free" },
];

export function ServicesView() {
  const { services, rate, save, remove } = useServices();
  const { params, change } = useAddress();
  const toast = useToast();
  const [editing, setEditing] = useState<Subscription | "new" | null>(null);
  const [deleting, setDeleting] = useState<Subscription | null>(null);
  const all = services.data;
  const open = all?.find((service) => service.id === params.get("service")) ?? null;
  // Opening one is not a new filter: the page stays as it is.
  const show = (service: Subscription | null) => change({ service: service?.id ?? "" });
  const edit = (service: Subscription | "new") => {
    show(null);
    setEditing(service);
  };
  const askDelete = (service: Subscription) => {
    show(null);
    setDeleting(service);
  };

  return (
    <div className="ds">
      <Page>
        <PageHeader
          title="Services"
          description="What we subscribe to, what it costs and when it renews."
          actions={all && <Button label="Add service" size="sm" iconStart={<Plus size={18} />} onPress={() => edit("new")} />}
        />
        {all ? (
          <>
            {services.isError && (
              <div role="alert" className={styles.stale}>
                <Text variant="text-sm">The services couldn&apos;t be refreshed. What you see may be out of date.</Text>
                <TextLink label="Try again" tone="plain" underline="always" onPress={() => services.refetch()} />
              </div>
            )}
            <Spend services={all} rate={rate.data} loading={rate.isPending} inr={params.get("currency") === "INR"} onCurrency={(to) => change({ currency: to })} />
            <List services={all} onOpen={show} onEdit={edit} onDelete={askDelete} onAdd={() => edit("new")} />
          </>
        ) : services.isError ? (
          <ErrorState title="The services couldn't be loaded" onRetry={() => services.refetch()} retrying={services.isFetching} />
        ) : (
          <LoadingState label="Loading the services" />
        )}
      </Page>

      <ServiceDetails service={open} onClose={() => show(null)} onEdit={() => open && edit(open)} onDelete={() => open && askDelete(open)} />
      {editing && (
        <ServiceForm
          service={editing === "new" ? undefined : editing}
          tags={suggestedTags(all ?? [])}
          onClose={() => setEditing(null)}
          onSave={async (data, id) => {
            const saved = await save(data, id);
            toast({ kind: "success", title: id ? `${saved.vendor} was saved` : `${saved.vendor} was added` });
          }}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title={`Delete ${deleting?.vendor}?`}
        confirmLabel="Delete service"
        busyLabel="Deleting…"
        destructive
        onConfirm={async () => {
          if (!deleting) return;
          await remove(deleting.id);
          toast({ kind: "success", title: `${deleting.vendor} was deleted` });
        }}
      >
        It leaves this list for everyone and its renewal reminders stop. The subscription itself is not cancelled. This can&apos;t be undone.
      </ConfirmDialog>
    </div>
  );
}

function Spend({ services, rate, loading, inr, onCurrency }: { services: Subscription[]; rate?: number; loading: boolean; inr: boolean; onCurrency: (currency: string) => void }) {
  const active = services.filter((service) => service.status === "Active");
  const count = (tier: string) => active.filter((service) => pricingTier(service) === tier).length;
  // Null when it can't be worked out truthfully: without the rate, rupees and dollars can't be added up.
  const usd = estimatedMonthlyUSD(services, rate ?? null);
  const total = usd === null || (inr && !rate) ? null : inr ? usd * rate! : usd;
  // An estimate: from 100 on, without the cents. They wouldn't fit on a phone.
  const round = (value: number) => (value < 100 ? money(value, inr ? "INR" : "USD") : money(Math.round(value), inr ? "INR" : "USD").replace(/\.00$/, ""));
  const show = (months: number) => (total !== null ? round(total * months) : loading ? undefined : null);
  const kinds = [`${count("PAID")} paid`, count("FREEMIUM") && `${count("FREEMIUM")} freemium`, `${count("FREE")} free`].filter(Boolean).join(", ");
  return (
    <section aria-label="Spend" className={styles.spend}>
      <Totals
        items={[
          { label: "Active", value: active.length },
          { label: "Per month", value: show(1) },
          { label: "Per year", value: show(12) },
        ]}
      />
      <div className={styles.under}>
        <Text variant="text-sm" color="color-white-400">
          {`${kinds}. ${total === null && !loading ? "The exchange rate couldn't be loaded, so the totals can't be worked out." : `The totals are estimates${inr && rate ? `, at ${money(rate, "INR")} for a dollar` : ""}.`}`}
        </Text>
        <FilterTabs
          label="Currency of the totals"
          tabs={[
            { id: "USD", label: "USD" },
            { id: "INR", label: "INR" },
          ]}
          value={inr ? "INR" : "USD"}
          onChange={(to) => onCurrency(to === "INR" ? to : "")}
        />
      </div>
    </section>
  );
}

function List({ services, onOpen, onEdit, onDelete, onAdd }: { services: Subscription[]; onOpen: (service: Subscription) => void; onEdit: (service: Subscription) => void; onDelete: (service: Subscription) => void; onAdd: () => void }) {
  const { params, change } = useAddress();
  const get = (name: string) => params.get(name) ?? "";
  const tags = tagsInUse(services);
  const filters = { q: get("q").trim(), tag: get("tag"), pricing: get("price"), status: get("status") };
  const filtering = Object.values(filters).some(Boolean);
  const [text, type] = useSearchText(get("q"), (q) => change({ q }));
  const [closed, setClosed] = useClosedGroups();
  const clear = () => {
    type("");
    change({ q: "", tag: "", price: "", status: "" });
  };

  const found = services.filter((service) => matches(service, filters));
  const grouped = tags.length > 0 && get("group") !== "off";
  const groups = groupByTag(found).map(({ tag, items }) => ({ name: tag ?? NO_TAG, items }));
  // A search or a tag opens every group, so nothing that matches stays hidden.
  const allOpen = !!filters.q || !!filters.tag;
  const isOpen = (name: string) => allOpen || !closed.includes(name);

  const columns: Column<Subscription>[] = [
    {
      key: "service",
      header: "Service",
      kind: "main",
      cell: (service) => (
        <span className={styles.name}>
          {service.vendor}
          <span>{service.purpose || service.name}</span>
          {!!service.products?.length && <span>{`Uses ${service.products.map((product) => product.name).join(", ")}`}</span>}
        </span>
      ),
    },
    { key: "plan", header: "Plan", extra: true, cell: (service) => service.plan || <None /> },
    {
      key: "amount",
      header: "Amount",
      cell: (service) => {
        const { amount, note } = price(service);
        return (
          <span className={styles.amount} data-words>
            {amount}
            {note && <span>{note}</span>}
          </span>
        );
      },
    },
    { key: "date", header: "Next billing", cell: (service) => dateOnly(service.nextBillingDate ?? "") || <None /> },
    { key: "renewal", header: "Renews by itself", extra: true, cell: (service) => renews(service) || <None /> },
    { key: "status", header: "Status", cell: (service) => <StatusTag status={serviceStatus(service.status)} /> },
    { key: "person", header: "Responsible", extra: true, cell: (service) => service.responsiblePerson || service.owner || <None /> },
    {
      key: "actions",
      header: "Actions",
      kind: "actions",
      cell: (service) => (
        <Menu
          label={`Actions for ${service.vendor}`}
          items={[
            ...(service.vendorUrl ? [{ label: "Open dashboard", icon: <ExternalLink size={16} />, href: service.vendorUrl, newTab: true }] : []),
            { label: "Edit", icon: <Pencil size={16} />, onSelect: () => onEdit(service) },
            { label: "Delete", icon: <Trash2 size={16} />, destructive: true, separated: true, onSelect: () => onDelete(service) },
          ]}
        />
      ),
    },
  ];
  const table = (label: string, rows: Subscription[]) => <DataTable label={label} columns={columns} rows={rows} rowKey={(service) => service.id} onOpen={onOpen} empty="No services" />;

  if (!services.length)
    return (
      <EmptyState title="No services yet" action={<Button label="Add service" size="sm" onPress={onAdd} />}>
        Add what we pay for, and the free tools we depend on.
      </EmptyState>
    );
  return (
    <section aria-label="All services">
      <div className={styles.filters}>
        <SearchField label="Search services" placeholder="Search services" value={text} onChange={type} />
        {tags.length > 0 && <Select label="Tag" labelHidden value={filters.tag} options={[{ value: "", label: "All tags" }, ...tags.map((tag) => ({ value: tag, label: tag }))]} onChange={(e) => change({ tag: e.target.value })} />}
        <Select label="Price" labelHidden value={filters.pricing} options={PRICES} onChange={(e) => change({ price: e.target.value })} />
        <Select label="Status" labelHidden value={filters.status} options={[{ value: "", label: "All statuses" }, ...STATUSES]} onChange={(e) => change({ status: e.target.value })} />
      </div>
      <div className={styles.under}>
        <div role="status">
          <Text variant="text-sm" color="color-white-400">
            {filtering ? `${found.length} of ${services.length} services` : `${services.length} services`}
          </Text>
        </div>
        <div className={styles.view}>
          {filtering && found.length > 0 && <TextLink label="Clear filters" tone="soft" onPress={clear} />}
          {grouped && !allOpen && groups.length > 1 && (
            <TextLink label={closed.length ? "Open all" : "Close all"} tone="soft" onPress={() => setClosed(closed.length ? [] : groups.map(({ name }) => name))} />
          )}
          {tags.length > 0 && <Switch label="Group by tag" checked={grouped} onChange={(on) => change({ group: on ? "" : "off" })} />}
        </div>
      </div>

      {!found.length ? (
        <EmptyState title="No service matches these filters" action={<Button label="Clear filters" size="sm" variant="secondary" onPress={clear} />} />
      ) : !grouped ? (
        table("Services", found)
      ) : (
        <div className={styles.groups}>
          {groups.map(({ name, items }) => (
            <section key={name} className={styles.group}>
              <h2>
                <button type="button" className={styles.toggle} aria-expanded={isOpen(name)} disabled={allOpen} onClick={() => setClosed(closed.includes(name) ? closed.filter((other) => other !== name) : [...closed, name])}>
                  <ChevronDown size={18} aria-hidden />
                  {name}
                  <span>{items.length}</span>
                </button>
              </h2>
              {isOpen(name) && table(name, items)}
            </section>
          ))}
        </div>
      )}
    </section>
  );
}

const None = () => <span className={styles.none}>None</span>;
