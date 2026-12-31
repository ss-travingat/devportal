/** What the browser tests don't reach: refusals, lockouts and sending a code again. */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import LoginPage from "@/app/login/page";

const fetch = vi.fn();
beforeEach(() => {
  fetch.mockReset();
  vi.stubGlobal("fetch", fetch);
});

const reply = (status: number, body: object = {}, headers = {}) => fetch.mockResolvedValueOnce(Response.json(body, { status, headers }));
const askForCode = async (email = "asha@travingat.com") => {
  render(<LoginPage />);
  await userEvent.type(screen.getByLabelText("Admin email"), `${email}{Enter}`);
};

it("doesn't ask for a code for other addresses", async () => {
  await askForCode("asha@example.com");
  expect(screen.getByLabelText("Admin email")).toHaveAccessibleDescription("Admins must use an @travingat.com email address.");
  expect(fetch).not.toHaveBeenCalled();
});

it("counts down after too many attempts, with the wait from the answer or its header", async () => {
  reply(429, {}, { "Retry-After": "90" });
  await askForCode();
  expect(await screen.findByRole("alert")).toHaveTextContent("Too many attempts. You can try again in 90s.");
  expect(screen.getByRole("button", { name: "Try again in 90s" })).toBeDisabled();
});

it("says what is wrong with a code, empties the boxes and takes a new one", async () => {
  reply(200);
  await askForCode();
  const first = await screen.findByLabelText("Digit 1 of 6");
  expect(first).toHaveFocus();
  expect(screen.getByRole("button", { name: /^Resend code in/ })).toBeDisabled();
  reply(400, { error: "That code has expired." });
  await userEvent.keyboard("123456");
  expect(await screen.findByRole("alert")).toHaveTextContent("That code has expired.");
  expect(JSON.parse(fetch.mock.lastCall![1].body)).toEqual({ email: "asha@travingat.com", code: "123456" });
  expect(first).toHaveValue("");
  expect(first).toHaveFocus();
});

it("says when the network fails", async () => {
  fetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));
  await askForCode();
  expect(await screen.findByText("Network error. Please try again.")).toBeInTheDocument();
});
