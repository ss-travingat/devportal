"use client";

import { dateTime, DetailNote, DetailRow, DetailRows, DetailSection, NewTabLink, panelFooter, SidePanel, StatusTag, serviceStatus } from "@/components/ui";
import { dateOnly } from "@/components/ui/dateTime";
import { Button, Text } from "@/design-system";
import { money } from "@/lib/renewals";
import type { Subscription } from "@/types/subscription";
import { price, productPrice, renews } from "./services";
import styles from "./services.module.css";

export function ServiceDetails({ service, onClose, onEdit, onDelete }: { service: Subscription | null; onClose: () => void; onEdit: () => void; onDelete: () => void }) {
  return (
    <SidePanel
      open={!!service}
      onClose={onClose}
      title={service?.vendor ?? ""}
      description={service?.purpose || service?.name}
      footer={panelFooter(
        null,
        <>
          <Button label="Delete" variant="secondary" size="md" grow onPress={onDelete} />
          <Button label="Edit" size="md" grow onPress={onEdit} />
        </>,
      )}
    >
      {service && <Body service={service} />}
    </SidePanel>
  );
}

function Body({ service }: { service: Subscription }) {
  const live = service.liveCost;
  const { amount, note } = price(service);
  return (
    <>
      <DetailSection title="Billing">
        <DetailRows>
          <DetailRow label="Status">
            <StatusTag status={serviceStatus(service.status)} />
          </DetailRow>
          <DetailRow label="Amount">{note ? `${amount}, ${note.toLowerCase()}` : amount}</DetailRow>
          <DetailRow label="Plan" none="Not written down">
            {service.plan}
          </DetailRow>
          <DetailRow label="Next billing date" none="None">
            {dateOnly(service.nextBillingDate ?? "")}
          </DetailRow>
          <DetailRow label="Renews by itself" none="Not written down">
            {renews(service)}
          </DetailRow>
          {service.notificationRecipients && <DetailRow label="Reminders to">{service.notificationRecipients}</DetailRow>}
        </DetailRows>
      </DetailSection>

      {live && (
        <DetailSection title={`Cost so far${live.periodStart ? `, since ${dateOnly(live.periodStart)}` : ""}`}>
          {live.services.length === 0 ? (
            <DetailNote>Nothing has been charged yet.</DetailNote>
          ) : (
            <table className={styles.costs}>
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col">Used</th>
                  <th scope="col">Cost</th>
                </tr>
              </thead>
              <tbody>
                {live.services.map((used) => (
                  <tr key={`${used.family}|${used.name}|${used.unit}`}>
                    <td>{used.name}</td>
                    <td>{`${used.quantity.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${used.unit}`}</td>
                    <td>{money(used.cost, live.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <DetailNote>{`Usage only, without fixed plans. Updated ${dateTime(live.fetchedAt)}.`}</DetailNote>
          {live.error && (
            <Text variant="text-sm" color="color-danger-300">
              {`The last update failed: ${live.error}`}
            </Text>
          )}
        </DetailSection>
      )}

      {!!service.products?.length && (
        <DetailSection title="Products we use">
          <DetailRows>
            {service.products.map(({ name, purpose }, i) => (
              <DetailRow key={i} label={name} none="Not written down">
                {[purpose, productPrice(service, name)].filter(Boolean).join(". ")}
              </DetailRow>
            ))}
          </DetailRows>
        </DetailSection>
      )}

      <DetailSection title="Account">
        <DetailRows>
          <DetailRow label="Person responsible" none="Nobody yet">
            {service.responsiblePerson || service.owner}
          </DetailRow>
          <DetailRow label="Account email" none="Not written down">
            {service.ownerEmail}
          </DetailRow>
          <DetailRow label="Billing email" none="Not written down">
            {service.billingEmail}
          </DetailRow>
          <DetailRow label="Tags" none="None">
            {service.tags?.join(", ")}
          </DetailRow>
          <DetailRow label="Dashboard" none="Not written down">
            {service.vendorUrl && <NewTabLink label="Open" href={service.vendorUrl} />}
          </DetailRow>
        </DetailRows>
      </DetailSection>

      {service.notes && (
        <DetailSection title="Notes">
          <Text variant="text-sm" color="color-white-200">
            <span className={styles.notes}>{service.notes}</span>
          </Text>
        </DetailSection>
      )}
    </>
  );
}
