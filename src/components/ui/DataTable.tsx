"use client";

import type { MouseEvent, ReactNode } from "react";
import { Text } from "@/design-system";
import styles from "./DataTable.module.css";

export interface Column<Row> {
  key: string;
  /** The heading. For a column of buttons it is read out but not shown. */
  header: string;
  cell: (row: Row) => ReactNode;
  /** main: the row's name, and what opens it. actions: buttons, at the end of the row. */
  kind?: "main" | "actions";
  /** Left out when the table is too narrow for every column. On phones it shows: each value has its own line there. */
  extra?: boolean;
}

/** A list. On phones each row becomes a block with the column names beside the values. */
export function DataTable<Row>({
  label,
  columns,
  rows,
  rowKey,
  onOpen,
  empty,
}: {
  /** What the table lists, for screen readers. */
  label: string;
  columns: Column<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string | number;
  /** Called when a row is pressed. The main cell becomes a button, so the keyboard can open the row too. */
  onOpen?: (row: Row) => void;
  /** Said in the table when no row is left, such as after a search. */
  empty: string;
}) {
  const pressRow = (row: Row) => (e: MouseEvent<HTMLTableRowElement>) => {
    const target = e.target as Element;
    // Not a press on something of its own, one that came from a menu drawn elsewhere, or the end of a text selection.
    if (!e.currentTarget.contains(target) || target.closest("a, button, input, select, label")) return;
    if (window.getSelection()?.toString()) return;
    onOpen?.(row);
  };
  return (
    <div className={styles.frame}>
      <table className={styles.table} aria-label={label}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={column.extra ? styles.extra : undefined}>
                <span className={column.kind === "actions" ? "sr-only" : styles.head}>{column.header}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className={onOpen && styles.pressable} onClick={onOpen && pressRow(row)}>
              {columns.map((column) => (
                <td
                  key={column.key}
                  className={column.kind === "main" ? styles.main : column.kind === "actions" ? styles.end : column.extra ? styles.extra : undefined}
                  data-label={column.kind ? undefined : column.header}
                >
                  <div className={styles.cell}>
                    {column.kind === "main" && onOpen ? (
                      <button type="button" className={styles.open} onClick={() => onOpen(row)}>
                        {column.cell(row)}
                      </button>
                    ) : (
                      column.cell(row)
                    )}
                  </div>
                </td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className={styles.empty}>
                <Text variant="text-sm" color="color-white-400" align="center">
                  {empty}
                </Text>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
