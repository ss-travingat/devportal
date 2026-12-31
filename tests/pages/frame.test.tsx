/** The frame's links and who is signed in, and the page shown when one crashes. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PageError from "@/app/error";
import AppShell from "@/components/shell/AppShell";
import { currentHref } from "@/components/shell/nav";
import { signOut } from "@/lib/sign-out";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
vi.mock("@/lib/sign-out", () => ({ signOut: vi.fn() }));

const show = (session: object) => {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json(session)));
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AppShell>page</AppShell>
    </QueryClientProvider>,
  );
};

beforeEach(() => {
  delete document.documentElement.dataset.sidebar;
});

it.each([
  ["/", "/"],
  ["/tech-docs/Runbook", "/tech-docs"],
  ["/media-engine/m3", "/media-engine"],
  ["/media-engineering", undefined],
  ["/ui-parts", undefined],
])("%s marks %s", (path, href) => expect(currentHref(path)).toBe(href));

describe("the frame", () => {
  it("says who is signed in, and signs out", async () => {
    pathname = "/changelog/v0.3";
    show({ authenticated: true, account: { name: "", email: "asha@travingat.com", is_super_admin: true } });
    expect(await screen.findByText("asha@travingat.com")).toBeInTheDocument();
    expect(screen.getByText("Super admin")).toBeInTheDocument();
    expect(screen.getAllByRole("link", { current: "page" }).map((link) => link.textContent)).toEqual(["Changelog"]);
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(signOut).toHaveBeenCalledOnce();
  });

  it("is not around the login page", () => {
    pathname = "/login";
    show({});
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.getByText("page")).toBeInTheDocument();
  });
});

it("a page that crashed can be tried again", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const reset = vi.fn();
  render(<PageError error={new Error("No such thing")} reset={reset} />);
  expect(screen.getByRole("alert")).toHaveTextContent("No such thing");
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(reset).toHaveBeenCalledOnce();
  log.mockRestore();
});
