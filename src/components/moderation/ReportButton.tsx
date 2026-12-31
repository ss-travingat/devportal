"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { useToast } from "@/components/ui";
import { Button, Spinner } from "@/design-system";

/** Makes the PDF report in the browser. */
export function ReportButton() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      // The PDF library is large, so it only loads when someone asks for the report.
      const { downloadReport } = await import("@/lib/moderation-report");
      downloadReport();
    } catch {
      toast({ kind: "error", title: "The report couldn't be made. Try again." });
    }
    setBusy(false);
  };
  return <Button label={busy ? "Making the report…" : "Download report"} size="sm" disabled={busy} iconStart={busy ? <Spinner size={16} /> : <Download size={16} />} onPress={download} />;
}
