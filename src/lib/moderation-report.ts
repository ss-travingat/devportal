import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { OUTCOMES, RULES, SUMMARY, TEST_FINDINGS, TEST_TABLES } from '@/lib/moderation';

const MARGIN = 16;
const GREY = 95;

/** The moderation test report (A4), from the same data as the Media Moderation page. */
export function buildReport(): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const width = doc.internal.pageSize.getWidth() - 2 * MARGIN;
  const bottom = doc.internal.pageSize.getHeight() - 18;
  let y = 20;

  const room = (height: number) => {
    if (y + height > bottom) {
      doc.addPage();
      y = 20;
    }
  };
  const text = (value: string, size: number, options: { bold?: boolean; grey?: boolean; indent?: number } = {}) => {
    const { bold = false, grey = false, indent = 0 } = options;
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size).setTextColor(grey ? GREY : 20);
    const lines: string[] = doc.splitTextToSize(value, width - indent);
    const line = size * 0.48;
    room(lines.length * line);
    doc.text(lines, MARGIN + indent, y, { lineHeightFactor: 1.36 });
    y += lines.length * line;
  };
  // A heading never stays alone at the bottom of a page.
  const heading = (value: string, needs = 45) => {
    y += 6;
    room(needs);
    text(value, 13, { bold: true });
    y += 1;
  };
  const table = (head: string[], body: string[][], numbers = false) => {
    autoTable(doc, {
      startY: y,
      margin: { left: MARGIN, right: MARGIN, bottom: 18 },
      head: [head],
      body,
      theme: 'grid',
      rowPageBreak: 'avoid',
      styles: { font: 'helvetica', fontSize: 9.5, cellPadding: 2.2, textColor: 30, lineColor: 215, lineWidth: 0.2 },
      headStyles: { fillColor: 242, textColor: 30, fontStyle: 'bold' },
      columnStyles: { 0: { fontStyle: 'bold' } },
      didParseCell: ({ cell, column }) => {
        if (numbers && column.index > 0) cell.styles.halign = 'right';
      },
    });
    y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;
  };

  doc.setProperties({ title: 'Media moderation: test report' });
  text('Media moderation: test report', 19, { bold: true });
  text('Travingat. Test of 26 December 2026.', 10.5, { grey: true });

  heading('Where it stands');
  table(['', 'Now', 'Details'], SUMMARY.map((s) => [s.label, s.value, s.note]));

  for (const t of TEST_TABLES) {
    heading(t.title, 65);
    text(t.note, 10, { grey: true });
    table(['', 'Amazon', 'Amazon, final rules', 'Google'], t.rows.map((r) => [r.label, r.amazon, r.final, r.google]), true);
  }

  heading('What we learned');
  for (const finding of TEST_FINDINGS) {
    room(10);
    doc.setFont('helvetica', 'normal').setFontSize(10.5).setTextColor(20).text('\u2022', MARGIN, y);
    text(finding, 10.5, { indent: 5 });
    y += 1.2;
  }

  heading('What will happen to a photo');
  table(['Result', 'Photo is', 'What follows'], OUTCOMES.map((o) => [o.result, o.action, o.detail]));

  heading('Rules');
  text('Adjusted after the test, and to be confirmed by the trial. We use the Amazon column.', 10, { grey: true });
  table(['Action', 'Amazon Rekognition', 'Google Vision'], RULES.map((r) => [r.action, r.amazon, r.google]));

  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFont('helvetica', 'normal').setFontSize(8.5).setTextColor(GREY);
    doc.text(`Page ${page} of ${pages}`, MARGIN + width, bottom + 8, { align: 'right' });
  }
  return doc;
}

export function downloadReport() {
  buildReport().save('travingat-media-moderation-report.pdf');
}
