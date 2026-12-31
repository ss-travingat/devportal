import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ServiceForm } from "@/components/services/ServiceForm";
import { EMPTY, matches, price, productPrice, renews, renewsByItself, toForm, toSave, withPricing } from "@/components/services/services";
import { addTags } from "@/components/services/TagField";
import { SaveError } from "@/components/services/useServices";
import type { Subscription } from "@/types/subscription";

const service = (changes: Partial<Subscription> = {}) =>
  ({ id: "1", vendor: "Cloudflare", purpose: "CDN", amount: "25", currency: "USD", billingFrequency: "Monthly", nextBillingDate: "2027-01-11", status: "Active", autoRenewal: "On", tags: ["Hosting"], products: [{ name: "R2", purpose: "Photos" }], ...changes }) as Subscription;
const liveCost = { amount: "3.2", currency: "USD", periodStart: "", fetchedAt: "", error: "", services: [{ family: "R2", name: "R2 storage", unit: "GB", quantity: 1, cost: "3.2" }] };

describe("a service", () => {
  it("says what it costs", () => {
    expect(price(service())).toEqual({ amount: "$25.00", note: "Monthly" });
    expect(price(service({ amount: "0.00" }))).toEqual({ amount: "Free", note: "" });
    expect(price(service({ isFree: true, billingFrequency: "Freemium" })).amount).toBe("Freemium");
    expect(price(service({ liveCost }))).toEqual({ amount: "$3.20", note: "So far this period" });
    expect(price(service({ liveCost: { ...liveCost, error: "timeout" } })).note).toBe("May be out of date");
    expect([productPrice(service({ liveCost }), "R2"), productPrice(service({ liveCost }), "Workers"), productPrice(service(), "R2")]).toEqual(["$3.20", "No charge", ""]);
    expect([renews(service()), renews(service({ autoRenewal: "Off" })), renews(service({ autoRenewal: undefined, amount: "0" })), renews(service({ autoRenewal: undefined }))]).toEqual(["Yes", "No", "Doesn't apply", ""]);
  });

  it("is found by every word, tag, price and status together", () => {
    const none = { q: "", tag: "", pricing: "", status: "" };
    expect(matches(service(), none)).toBe(true);
    expect(matches(service(), { ...none, q: "photos  CLOUD" })).toBe(true);
    expect(matches(service(), { ...none, q: "photos github" })).toBe(false);
    expect(matches(service(), { q: "cdn", tag: "Hosting", pricing: "PAID", status: "Active" })).toBe(true);
    expect(matches(service(), { ...none, tag: "AI" })).toBe(false);
    expect(matches(service(), { ...none, pricing: "FREE" })).toBe(false);
  });
});

describe("the form's values", () => {
  it("open and save without changing anything", () => {
    const saved = toSave(toForm(service({ notes: "Two accounts", vendorUrl: "https://dash.cloudflare.com" })));
    expect(saved).toMatchObject({ vendor: "Cloudflare", purpose: "CDN", amount: "25.00", isFree: false, billingFrequency: "Monthly", nextBillingDate: "2027-01-11", tags: ["Hosting"], products: [{ name: "R2", purpose: "Photos" }], notes: "Two accounts", vendorUrl: "https://dash.cloudflare.com" });
    expect(toForm(service({ amount: "0.00", billingFrequency: "Freemium" }))).toMatchObject({ isFree: true, billingFrequency: "Freemium" });
  });

  it("drop the amount and date when it becomes free, and ask for them again when paid", () => {
    const free = withPricing(toForm(service()), "Free");
    expect(free).toMatchObject({ isFree: true, amount: "0.00", nextBillingDate: "", autoRenewal: "N/A", billingFrequency: "Free" });
    expect(renewsByItself(free)).toBe(false);
    expect(withPricing(free, "Paid")).toMatchObject({ isFree: false, amount: "", autoRenewal: "On", billingFrequency: "Monthly" });
    expect(renewsByItself(EMPTY)).toBe(true);
  });

  it("keep one spelling of a tag", () => {
    expect(addTags(["AI"], " ai, dev  TOOLS,, New ", ["Dev tools"])).toEqual(["AI", "Dev tools", "New"]);
  });
});

describe("the form", () => {
  const show = (onSave = vi.fn(async () => {}), onClose = vi.fn(), open?: Subscription) => {
    render(<ServiceForm service={open} tags={["AI"]} onSave={onSave} onClose={onClose} />);
    return { onSave, onClose };
  };

  it("says what is missing, goes to the first one, and sends nothing", async () => {
    const { onSave } = show();
    await userEvent.click(screen.getByRole("button", { name: "Add service" }));
    expect(screen.getByLabelText("Service name")).toHaveAccessibleDescription("Service name is required.");
    expect(screen.getByLabelText("Amount")).toBeInvalid();
    expect(screen.getByText("4 fields need a change.")).toBeInTheDocument();
    await vi.waitFor(() => expect(screen.getByLabelText("Service name")).toHaveFocus());
    expect(onSave).not.toHaveBeenCalled();
    await userEvent.selectOptions(screen.getByLabelText("Pricing"), "Free");
    expect(screen.getByText("2 fields need a change.")).toBeInTheDocument();
  });

  it("saves what was typed", async () => {
    const { onSave, onClose } = show();
    await userEvent.type(screen.getByLabelText("Service name"), "Claude ");
    await userEvent.type(screen.getByLabelText("What it is for"), "Code");
    await userEvent.selectOptions(screen.getByLabelText("Pricing"), "Freemium");
    await userEvent.type(screen.getByLabelText(/^Tags/), "ai{Enter}Work");
    await userEvent.click(screen.getByRole("button", { name: "Add service" }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ vendor: "Claude", purpose: "Code", isFree: true, amount: "0.00", billingFrequency: "Freemium", tags: ["AI", "Work"] }), undefined);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("stays open with everything typed when saving fails, and marks the field", async () => {
    const { onClose } = show(vi.fn(() => Promise.reject(new SaveError("That name is taken.", { vendor: "That name is taken." }))), vi.fn(), service());
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByLabelText("Service name")).toHaveAccessibleDescription("That name is taken.");
    expect(screen.getByLabelText("Service name")).toHaveValue("Cloudflare");
    expect(onClose).not.toHaveBeenCalled();
  });

  it("asks before it throws changes away, and only then", async () => {
    const { onClose } = show(undefined, undefined, service());
    await userEvent.type(screen.getByLabelText("Service name"), "!");
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(onClose).toHaveBeenCalled();
  });
});
