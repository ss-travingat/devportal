import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useSearchText } from "@/lib/use-address";

const start = (q = "") => {
  const change = vi.fn();
  const hook = renderHook(({ q }) => useSearchText(q, change), { initialProps: { q } });
  return { change, text: () => hook.result.current[0], type: (text: string) => act(() => hook.result.current[1](text)), address: (q: string) => hook.rerender({ q }) };
};

it("keeps what is typed while the address is behind", () => {
  const box = start();
  for (const text of ["s", "sa", "san"]) box.type(text);
  expect(box.text()).toBe("san");
  for (const q of ["s", "sa"]) {
    box.address(q);
    expect(box.text()).toBe("san");
  }
  box.type("sant");
  box.address("san");
  box.address("sant");
  expect(box.text()).toBe("sant");
  expect(box.change.mock.calls.flat()).toEqual(["s", "sa", "san", "sant"]);
});

it("takes the address's text when a link changed it, also back to where it began", () => {
  const box = start("goa");
  expect(box.text()).toBe("goa");
  box.type("goat");
  box.address("goat");
  box.address("goa");
  expect(box.text()).toBe("goa");
  box.address("");
  expect(box.text()).toBe("");
  box.type("k");
  expect(box.text()).toBe("k");
});
