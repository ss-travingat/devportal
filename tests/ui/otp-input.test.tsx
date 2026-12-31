/**
 * The 6-box sign-in code input on /login: typing, Backspace, arrows, paste and
 * phone autofill, and onComplete firing once the last box is filled.
 */
import { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OtpInput } from "@/components/ui";

function Harness({ onComplete }: { onComplete?: (code: string) => void }) {
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""));
  return (
    <>
      <OtpInput value={digits} onChange={setDigits} onComplete={onComplete} />
      <output data-testid="value">{digits.map((d) => d || "_").join("")}</output>
    </>
  );
}

const boxes = () => screen.getAllByRole("textbox") as HTMLInputElement[];
const value = () => screen.getByTestId("value").textContent;

describe("OtpInput", () => {
  it("shows six labelled boxes", () => {
    render(<Harness />);
    expect(boxes()).toHaveLength(6);
    expect(boxes()[0]).toHaveAttribute("autocomplete", "one-time-code");
    expect(boxes()[0]).toHaveAttribute("inputmode", "numeric");
    expect(screen.getByLabelText("Digit 6 of 6")).toBeInTheDocument();
  });

  it("moves to the next box as you type and completes with the full code", async () => {
    const onComplete = vi.fn();
    render(<Harness onComplete={onComplete} />);
    await userEvent.click(boxes()[0]);
    await userEvent.keyboard("12345");
    expect(value()).toBe("12345_");
    expect(boxes()[5]).toHaveFocus();
    expect(onComplete).not.toHaveBeenCalled();
    await userEvent.keyboard("6");
    expect(value()).toBe("123456");
    expect(onComplete).toHaveBeenCalledExactlyOnceWith("123456");
  });

  it("ignores anything that isn't a digit", async () => {
    render(<Harness />);
    await userEvent.click(boxes()[0]);
    await userEvent.keyboard("a-1 b");
    expect(value()).toBe("1_____");
  });

  it("Backspace clears the box, then steps back and clears the previous one", async () => {
    render(<Harness />);
    await userEvent.click(boxes()[0]);
    await userEvent.keyboard("123");
    expect(boxes()[3]).toHaveFocus();
    await userEvent.keyboard("{Backspace}");
    expect(value()).toBe("12____");
    expect(boxes()[2]).toHaveFocus();
    await userEvent.keyboard("{Backspace}");
    expect(value()).toBe("1_____");
  });

  it("arrow keys move between boxes and typing replaces a digit", async () => {
    render(<Harness />);
    await userEvent.click(boxes()[0]);
    await userEvent.keyboard("123");
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(boxes()[1]).toHaveFocus();
    await userEvent.keyboard("9");
    expect(value()).toBe("193___");
    expect(boxes()[2]).toHaveFocus();
  });

  it("pasting a whole code fills every box from the first, whichever box has focus", async () => {
    const onComplete = vi.fn();
    render(<Harness onComplete={onComplete} />);
    await userEvent.click(boxes()[3]);
    await userEvent.paste("Your code: 482 913");
    expect(value()).toBe("482913");
    expect(onComplete).toHaveBeenCalledWith("482913");
  });

  it("phone autofill dropping the whole code into the first box spreads it out", () => {
    const onComplete = vi.fn();
    render(<Harness onComplete={onComplete} />);
    // Autofill sets the first box's value in one go (that box allows 6 characters).
    fireEvent.change(boxes()[0], { target: { value: "705218" } });
    expect(value()).toBe("705218");
    expect(onComplete).toHaveBeenCalledWith("705218");
  });
});
