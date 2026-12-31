/**
 * The parts only devportal uses, built from the design system's primitives and theme. They are not design system parts.
 * For a button, text, tag, dialog and so on, import the primitive from "@/design-system".
 *
 * Copied from admin (src/components/admin/ui, same file names): ConfirmDialog, DataTable, Details, fields, FilterTabs,
 * Menu, OtpInput, page, Pagination, SidePanel, StatusTag, toasts, Totals, useIsPhone, useListAddress. A fix to one of
 * them belongs in both.
 *
 * Only here: dateTime, LinkList, ServerSwitch, status, UploadArea, and in ./doc the parts for documents. Import those from
 * "@/components/ui/doc": they bring the Markdown reader with them.
 */
export * from "./ConfirmDialog";
export * from "./DataTable";
export * from "./dateTime";
export * from "./Details";
export * from "./fields";
export * from "./FilterTabs";
export * from "./LinkList";
export * from "./Menu";
export * from "./OtpInput";
export * from "./page";
export * from "./Pagination";
export * from "./ServerSwitch";
export * from "./SidePanel";
export * from "./status";
export * from "./StatusTag";
export * from "./toasts";
export * from "./Totals";
export * from "./UploadArea";
export * from "./useIsPhone";
export * from "./useListAddress";
