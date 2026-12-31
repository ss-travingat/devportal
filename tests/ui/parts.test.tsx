import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  ConfirmDialog,
  DataTable,
  dateTime,
  fileStatus,
  Menu,
  Pagination,
  SearchField,
  ServerNotice,
  ServerSwitch,
  serviceStatus,
  Switch,
  TextField,
  ToastProvider,
  UploadArea,
  useToast,
  type ConfirmDialogProps,
} from "@/components/ui";

describe("statuses", () => {
  it.each([
    ["SUCCESS", "Done", "live"],
    ["READY", "Done", "live"],
    ["FAILURE", "Failed", "problem"],
    ["error", "Failed", "problem"],
    ["PENDING", "Waiting", "waiting"],
    ["SOMETHING_NEW", "SOMETHING_NEW", "neutral"],
  ])("shows a file's %s as %s", (raw, label, tone) => expect(fileStatus(raw)).toEqual({ label, tone }));

  it("shows a service's status", () => {
    expect(serviceStatus("Active")).toEqual({ label: "Active", tone: "live" });
    expect(serviceStatus("Something new").label).toBe("Something new");
  });
});

describe("dateTime", () => {
  it("is in IST and 24 hours", () => {
    expect(dateTime("2026-12-23T20:25:00Z")).toBe("24 Dec 2026, 01:55 IST");
    expect(dateTime("2026-09-30T18:30:00Z")).toBe("1 Oct 2026, 00:00 IST");
    expect(dateTime("2026-09-05T06:00:00Z")).toBe("5 Sep 2026, 11:30 IST");
  });
  it.each([null, undefined, "", "never"])("is empty for %s", (raw) => expect(dateTime(raw)).toBe(""));
});

describe("ServerSwitch", () => {
  it("says which server is chosen and changes it", async () => {
    const onChange = vi.fn();
    render(<ServerSwitch value="prod" onChange={onChange} />);
    expect(screen.getByRole("radio", { name: "Production" })).toBeChecked();
    await userEvent.click(screen.getByRole("radio", { name: "Dev" }));
    expect(onChange).toHaveBeenCalledWith("dev");
  });

  it("warns on production too", () => {
    render(<ServerNotice server="prod" />);
    expect(screen.getByText(/affect the live site/)).toHaveTextContent("Production server.");
  });
});

describe("UploadArea", () => {
  const photo = new File(["x"], "a.jpg", { type: "image/jpeg" });
  const second = new File(["y"], "b.jpg", { type: "image/jpeg" });

  it("takes chosen files, the same one twice too", async () => {
    const onFiles = vi.fn();
    render(<UploadArea label="Choose photos" multiple onFiles={onFiles} />);
    await userEvent.upload(screen.getByLabelText("Choose photos"), photo);
    await userEvent.upload(screen.getByLabelText("Choose photos"), photo);
    expect(onFiles.mock.calls).toEqual([[[photo]], [[photo]]]);
  });

  it("takes dropped files, only one unless it allows more", () => {
    const onFiles = vi.fn();
    const { container } = render(<UploadArea label="Choose a photo" onFiles={onFiles} />);
    fireEvent.drop(container.firstElementChild!, { dataTransfer: { files: [photo, second] } });
    expect(onFiles).toHaveBeenCalledWith([photo]);
  });

  it("takes nothing while it is sending", () => {
    const onFiles = vi.fn();
    const { container } = render(<UploadArea label="Choose" progress={{ label: "Uploading 1 of 3", percent: 30 }} onFiles={onFiles} />);
    fireEvent.drop(container.firstElementChild!, { dataTransfer: { files: [photo] } });
    expect(onFiles).not.toHaveBeenCalled();
    expect(screen.getByRole("progressbar", { name: "Uploading 1 of 3" })).toHaveAttribute("aria-valuenow", "30");
    expect(screen.getByLabelText("Choose")).toBeDisabled();
  });
});

describe("fields", () => {
  it("ties the label and the error to the field", () => {
    render(<TextField label="Username" error="Already taken" />);
    const field = screen.getByLabelText("Username");
    expect(field).toBeInvalid();
    expect(field).toHaveAccessibleDescription("Already taken");
  });

  it("clears a search", async () => {
    const onChange = vi.fn();
    render(<SearchField label="Search users" placeholder="Search" value="asha" onChange={onChange} />);
    await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(onChange).toHaveBeenCalledWith("");
  });

  it("is a switch to screen readers", async () => {
    const onChange = vi.fn();
    render(<Switch label="Badge" checked={false} onChange={onChange} />);
    await userEvent.click(screen.getByRole("switch", { name: "Badge" }));
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe("DataTable", () => {
  const onOpen = vi.fn();
  const onSelect = vi.fn();
  const table = (rows: { id: number; email: string }[]) => (
    <DataTable
      label="Users"
      rows={rows}
      rowKey={(r) => r.id}
      onOpen={onOpen}
      empty="No users match."
      columns={[
        { key: "email", header: "Email", kind: "main", cell: (r) => r.email },
        { key: "id", header: "Number", cell: (r) => `No. ${r.id}` },
        {
          key: "actions",
          header: "Actions",
          kind: "actions",
          cell: (r) => <Menu label={`Actions for ${r.email}`} items={[{ label: "Delete", onSelect }]} />,
        },
      ]}
    />
  );

  it("opens a row by its name or anywhere on it, but not through its menu", async () => {
    onOpen.mockClear();
    render(table([{ id: 1, email: "asha@example.com" }]));
    await userEvent.click(screen.getByRole("button", { name: "asha@example.com" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByText("No. 1"));
    expect(onOpen).toHaveBeenCalledTimes(2);
    await userEvent.click(screen.getByRole("button", { name: "Actions for asha@example.com" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onOpen).toHaveBeenCalledTimes(2);
  });

  it("says when nothing is left", () => {
    render(table([]));
    expect(screen.getByText("No users match.")).toBeInTheDocument();
  });
});

describe("Menu", () => {
  it("works with the keyboard and gives focus back", async () => {
    const pick = vi.fn();
    render(
      <Menu
        label="Actions"
        items={[
          { label: "View", onSelect: pick },
          { label: "Edit", disabled: true, onSelect: pick },
          { label: "Site", href: "https://example.com", newTab: true },
        ]}
      />,
    );
    const button = screen.getByRole("button", { name: "Actions" });
    button.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByRole("menuitem", { name: "View" })).toHaveFocus());
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(pick).not.toHaveBeenCalled();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Site" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    expect(button).toHaveFocus();
  });
});

describe("Pagination", () => {
  it("says which rows are shown and stops at the ends", async () => {
    const onChange = vi.fn();
    render(<Pagination page={3} pageSize={25} total={60} onChange={onChange} />);
    expect(screen.getByText("51–60 of 60")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(onChange).toHaveBeenCalledWith(2);
  });

  it("is not drawn for one page", () => {
    const { container } = render(<Pagination page={1} pageSize={25} total={25} onChange={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("ConfirmDialog", () => {
  function Harness({ onConfirm, required = true }: { onConfirm: ConfirmDialogProps["onConfirm"]; required?: boolean }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button onClick={() => setOpen(true)}>Open</button>
        <ConfirmDialog
          open={open}
          onClose={() => setOpen(false)}
          title="Reject Asha?"
          confirmLabel="Reject"
          busyLabel="Rejecting…"
          reason={{ label: "Reason", required }}
          onConfirm={onConfirm}
        >
          Asha gets an email.
        </ConfirmDialog>
      </>
    );
  }
  const dialog = () => screen.getByRole("dialog", { name: "Reject Asha?" });

  it("needs the reason, passes it on and closes", async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    render(<Harness onConfirm={onConfirm} />);
    await userEvent.click(screen.getByText("Open"));
    await userEvent.click(within(dialog()).getByRole("button", { name: "Reject" }));
    expect(within(dialog()).getByRole("alert")).toHaveTextContent("Write a reason first.");
    await userEvent.type(within(dialog()).getByLabelText("Reason"), " Too few photos ");
    await userEvent.click(within(dialog()).getByRole("button", { name: "Reject" }));
    expect(onConfirm).toHaveBeenCalledWith("Too few photos");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("stays open with the error and the reason, and starts fresh next time", async () => {
    render(<Harness onConfirm={vi.fn().mockRejectedValue(new Error("Email server is down"))} />);
    await userEvent.click(screen.getByText("Open"));
    await userEvent.type(within(dialog()).getByLabelText("Reason"), "Photos");
    await userEvent.click(within(dialog()).getByRole("button", { name: "Reject" }));
    expect(await within(dialog()).findByRole("alert")).toHaveTextContent("Email server is down");
    expect(within(dialog()).getByLabelText("Reason")).toHaveValue("Photos");
    await userEvent.click(within(dialog()).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await userEvent.click(screen.getByText("Open"));
    expect(within(dialog()).getByLabelText("Reason")).toHaveValue("");
    expect(within(dialog()).queryByRole("alert")).not.toBeInTheDocument();
  });

  it("cannot be sent twice or closed while it runs", async () => {
    let finish = () => {};
    const onConfirm = vi.fn(() => new Promise<void>((done) => (finish = done)));
    render(<Harness onConfirm={onConfirm} required={false} />);
    await userEvent.click(screen.getByText("Open"));
    await userEvent.click(within(dialog()).getByRole("button", { name: "Reject" }));
    expect(within(dialog()).getByRole("button", { name: "Rejecting…" })).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    expect(dialog()).toBeInTheDocument();
    expect(onConfirm).toHaveBeenCalledTimes(1);
    finish();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});

describe("toasts", () => {
  function Ask() {
    const toast = useToast();
    return (
      <>
        <button onClick={() => toast({ title: "Saved" })}>Good</button>
        <button onClick={() => toast({ kind: "error", title: "Not saved" })}>Bad</button>
      </>
    );
  }

  it("lets good news go and keeps errors until they are closed", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(
        <ToastProvider>
          <Ask />
        </ToastProvider>,
      );
      await user.click(screen.getByText("Good"));
      await user.click(screen.getByText("Bad"));
      expect(screen.getByText("Saved")).toBeInTheDocument();
      await vi.advanceTimersByTimeAsync(6000);
      await waitFor(() => expect(screen.queryByText("Saved")).not.toBeInTheDocument());
      expect(screen.getByRole("alert")).toHaveTextContent("Not saved");
      await user.click(screen.getByRole("button", { name: "Close" }));
      expect(screen.queryByText("Not saved")).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});

it("Menu gives focus back to its button before it runs an action", async () => {
  let focused: Element | null = null;
  render(<Menu label="Actions for Asha" items={[{ label: "Delete", onSelect: () => (focused = document.activeElement) }]} />);
  await userEvent.click(screen.getByRole("button", { name: "Actions for Asha" }));
  await userEvent.click(screen.getByRole("menuitem", { name: "Delete" }));
  expect(focused).toBe(screen.getByRole("button", { name: "Actions for Asha" }));
});
