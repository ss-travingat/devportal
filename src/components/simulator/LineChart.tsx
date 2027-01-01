"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import styles from "./simulator.module.css";

export interface Point {
  x: number;
  revenue: number;
  cost: number;
}

/** 1, 2, 2.5 or 5, with zeros: the steps people count in. */
function niceStep(rough: number) {
  const size = 10 ** Math.floor(Math.log10(rough));
  return size * ([1, 2, 2.5, 5, 10].find((step) => step * size >= rough - 1e-9) ?? 10);
}

/** Revenue and costs as two lines, in the currency that is shown. The pointer, a finger or the arrow keys read one point. */
export function LineChart({
  label,
  points,
  mark,
  xLabel,
  yLabel,
  heading,
  money,
}: {
  label: string;
  points: Point[];
  /** A dashed line, such as where we are now. */
  mark?: { x: number; label: string };
  xLabel: (x: number) => string;
  yLabel: (y: number) => string;
  /** The first line of the box at a point. */
  heading: (x: number) => string;
  money: (amount: number) => string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [at, setAt] = useState<number | null>(null);
  useEffect(() => {
    if (!box.current || typeof ResizeObserver === "undefined") return;
    const watcher = new ResizeObserver(([entry]) => setWidth(Math.max(240, entry.contentRect.width)));
    watcher.observe(box.current);
    return () => watcher.disconnect();
  }, []);

  const height = 260;
  const edge = { left: 56, right: 14, top: 22, bottom: 30 };
  const last = points[points.length - 1].x;
  const highest = Math.max(1, ...points.flatMap(({ revenue, cost }) => [revenue, cost]));
  const step = niceStep(highest / 4);
  const top = Math.ceil(highest / step - 1e-9) * step;
  const x = (value: number) => edge.left + ((width - edge.left - edge.right) * value) / (last || 1);
  const y = (value: number) => height - edge.bottom - ((height - edge.top - edge.bottom) * value) / top;
  const path = (key: "revenue" | "cost") => points.map((point, i) => `${i ? "L" : "M"}${x(point.x).toFixed(1)} ${y(point[key]).toFixed(1)}`).join("");
  const xStep = Math.max(1, last <= 24 && Number.isInteger(last) ? (width < 480 ? 12 : width < 760 ? 6 : 3) : niceStep(last / (width < 480 ? 3 : 5)));
  const xTicks = Array.from({ length: Math.floor(last / xStep + 1e-9) + 1 }, (_, i) => i * xStep);

  const index = at === null ? null : Math.min(at, points.length - 1);
  const point = index === null ? null : points[index];
  const find = (e: PointerEvent<SVGSVGElement>) => {
    const left = e.clientX - e.currentTarget.getBoundingClientRect().left;
    const distance = (i: number) => Math.abs(x(points[i].x) - left);
    setAt(points.reduce((best, _, i) => (distance(i) < distance(best) ? i : best), 0));
  };
  const keys = (e: KeyboardEvent) => {
    const jump = { ArrowRight: 1, ArrowLeft: -1, Home: -Infinity, End: Infinity }[e.key];
    if (jump === undefined) return;
    e.preventDefault();
    setAt(Math.min(points.length - 1, Math.max(0, (index ?? 0) + jump)));
  };
  const markAtEnd = mark && x(mark.x) > width * 0.7;

  return (
    <div ref={box} className={styles.chart}>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={`${label}. Use the left and right arrow keys to read it.`}
        tabIndex={0}
        onPointerMove={find}
        onPointerDown={find}
        onPointerLeave={() => setAt(null)}
        onFocus={(e) => e.currentTarget.matches(":focus-visible") && setAt((now) => now ?? 0)}
        onBlur={() => setAt(null)}
        onKeyDown={keys}
      >
        {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step).map((value) => (
          <g key={value}>
            <line className={styles.grid} x1={edge.left} x2={width - edge.right} y1={y(value)} y2={y(value)} />
            <text x={edge.left - 10} y={y(value) + 4} textAnchor="end">
              {yLabel(value)}
            </text>
          </g>
        ))}
        {xTicks.map((value) => (
          <text key={value} x={x(value)} y={height - 8} textAnchor={value === 0 ? "start" : x(value) > width - 30 ? "end" : "middle"}>
            {xLabel(value)}
          </text>
        ))}
        {mark && mark.x <= last && (
          <g>
            <line className={styles.mark} x1={x(mark.x)} x2={x(mark.x)} y1={edge.top} y2={height - edge.bottom} />
            <text x={x(mark.x)} y={12} textAnchor={markAtEnd ? "end" : x(mark.x) < 90 ? "start" : "middle"}>
              {mark.label}
            </text>
          </g>
        )}
        <path className={styles.costLine} d={path("cost")} />
        <path className={styles.revenueLine} d={path("revenue")} />
        {point && (
          <g>
            <line className={styles.cross} x1={x(point.x)} x2={x(point.x)} y1={edge.top} y2={height - edge.bottom} />
            <circle className={styles.costDot} cx={x(point.x)} cy={y(point.cost)} r={5} />
            <circle className={styles.revenueDot} cx={x(point.x)} cy={y(point.revenue)} r={5} />
          </g>
        )}
      </svg>
      <div role="status" className={styles.tip} hidden={!point} style={point ? (x(point.x) > width / 2 ? { right: width - x(point.x) + 12 } : { left: x(point.x) + 12 }) : undefined}>
        {point && (
          <>
            <span>{heading(point.x)}</span>
            <b data-line="revenue">
              {money(point.revenue)} <span>earned</span>
            </b>
            <b data-line="cost">
              {money(point.cost)} <span>spent</span>
            </b>
            <b>
              {money(Math.abs(point.revenue - point.cost))} <span>{point.revenue < point.cost ? "loss" : "profit"}</span>
            </b>
          </>
        )}
      </div>
    </div>
  );
}
