'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  CreditCard,
  BookOpen,
  ArrowRight,
  Activity,
  Gauge,
  ExternalLink,
  Film,
  Cpu,
  TrendingDown,
  Upload,
  Layers,
  DollarSign,
  Palette,
  Component,
} from 'lucide-react';
import { FRAMER_COMPONENTS } from '@/lib/framer-components';
import { Subscription } from '@/types/subscription';
import { DocMeta } from '@/types/docs';
import { EngineStats } from '@/types/media';
import { estimatedMonthlyUSD, paidActiveSubscriptions } from '@/lib/spend';

export default function HomePage() {
  const [subscriptions, setSubscriptions] = useState<Subscription[] | null>(null);
  const [usdToInr, setUsdToInr] = useState<number | null>(null);
  const [docs, setDocs] = useState<DocMeta[]>([]);
  const [liveUploadsCount, setLiveUploadsCount] = useState<number | null>(null);
  const [engineStats, setEngineStats] = useState<EngineStats | null>(null);
  const [engineDown, setEngineDown] = useState(false);

  useEffect(() => {
    fetch('/api/media-engine/stats')
      .then((res) => res.json())
      .then((data) => {
        // Offline fallbacks return zeros with is_offline: never show those as real numbers
        if (data && !data.is_offline && typeof data.total_media === 'number') setEngineStats(data);
        else setEngineDown(true);
      })
      .catch(() => setEngineDown(true));
  }, []);

  useEffect(() => {
    fetch('/api/subscriptions')
      .then((res) => res.json())
      .then((data) => { if (Array.isArray(data)) setSubscriptions(data); })
      .catch(() => {});
    fetch('/api/fx')
      .then((res) => res.json())
      .then((data) => { if (typeof data.USD_TO_INR === 'number' && data.USD_TO_INR > 0) setUsdToInr(data.USD_TO_INR); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch('/api/docs')
      .then((res) => res.json())
      .then((data: DocMeta[]) => { if (Array.isArray(data)) setDocs(data); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch('/api/media-engine/uploads?filter=live')
      .then((res) => res.json())
      .then((data) => { if (!data.is_offline && !data.error && typeof data.total === 'number') setLiveUploadsCount(data.total); })
      .catch(() => {});
  }, []);

  const activeCount = subscriptions ? subscriptions.filter((s) => s.status === 'Active').length : null;
  const paidCount = subscriptions ? paidActiveSubscriptions(subscriptions).length : 0;
  // null = cannot be computed truthfully (not loaded, or FX rate missing for INR rows)
  const monthlyUSD = subscriptions && paidCount > 0 ? estimatedMonthlyUSD(subscriptions, usdToInr) : null;
  const monthlySpendLabel = monthlyUSD !== null
    ? `$${monthlyUSD.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : null;
  const spendSubtext =
    activeCount === null ? 'Unavailable'
    : activeCount === 0 ? 'No services tracked'
    : paidCount === 0 ? `${activeCount} active, all free`
    : monthlyUSD === null ? 'Exchange rate unavailable'
    : `${activeCount} active service${activeCount === 1 ? '' : 's'}`;
  const hasCompressionData = engineStats !== null && engineStats.total_media > 0;

  return (
    <div className="px-8 py-8 max-w-[1200px] w-full">

      {/* Page header */}
      <div className="mb-8">
        <h1 className="text-[22px] font-bold tracking-tight text-white">Developer Control Plane</h1>
        <p className="text-[13px] text-white/60 mt-1">
          Infrastructure, media pipeline, and cloud services for Travingat.
        </p>
      </div>

      {/* Metric tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-zinc-900/50 border border-zinc-800/60 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-semibold text-white uppercase tracking-[0.08em]">Media Assets</span>
            <Layers className="w-3.5 h-3.5 text-white/40" />
          </div>
          <div className="text-[28px] font-bold text-white leading-none font-mono">
            {engineStats ? engineStats.total_media.toLocaleString() : '—'}
          </div>
          <div className="text-[11px] text-white/40 mt-1.5">{engineDown ? "Couldn't be loaded" : 'Total processed'}</div>
        </div>

        <div className="bg-zinc-900/50 border border-zinc-800/60 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-semibold text-white uppercase tracking-[0.08em]">Compression</span>
            <TrendingDown className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-[28px] font-bold text-emerald-400 leading-none font-mono">
            {hasCompressionData ? `${engineStats.savings_pct}%` : '—'}
          </div>
          <div className="text-[11px] text-white/40 mt-1.5">{engineDown ? "Couldn't be loaded" : 'Average savings'}</div>
        </div>

        <div className="bg-zinc-900/50 border border-zinc-800/60 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-semibold text-white uppercase tracking-[0.08em]">Asset Uploads</span>
            <Upload className="w-3.5 h-3.5 text-white/40" />
          </div>
          <div className="text-[28px] font-bold text-white leading-none font-mono">
            {liveUploadsCount !== null ? liveUploadsCount.toLocaleString() : '—'}
          </div>
          <div className="text-[11px] text-white/40 mt-1.5">Ready to use</div>
        </div>

        <div className="bg-zinc-900/50 border border-zinc-800/60 rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] font-semibold text-white uppercase tracking-[0.08em]">Monthly Spend</span>
            <DollarSign className="w-3.5 h-3.5 text-white/40" />
          </div>
          <div className="text-[28px] font-bold text-white leading-none font-mono">
            {monthlySpendLabel ?? '—'}
          </div>
          <div className="text-[11px] text-white/40 mt-1.5">{spendSubtext}</div>
        </div>
      </div>

      {/* Section label */}
      <div className="mb-4">
        <span className="text-[11px] font-semibold text-white/40 uppercase tracking-[0.1em]">Modules</span>
      </div>

      {/* Module cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">

        {/* Media Engine */}
        <Link
          href="/media-engine"
          className="group relative p-5 bg-zinc-900/40 hover:bg-zinc-900/70 border border-zinc-800/60 hover:border-zinc-700/80 rounded-xl cursor-pointer transition-all duration-200 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-zinc-800/60 border border-zinc-700/40 rounded-lg">
                <Cpu className="w-4 h-4 text-white" />
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md border border-zinc-700/40 bg-zinc-800/40 text-white font-semibold">
                  {engineStats
                    ? `${engineStats.total_media.toLocaleString()} Assets`
                    : engineDown
                      ? "Can't be reached"
                      : 'Loading...'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 mb-1.5">
              <h2 className="text-[15px] font-semibold text-white">Media Engine</h2>
              <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-zinc-800/60 text-white border border-zinc-700/40">
                Core
              </span>
            </div>
            <p className="text-[12px] text-white/60 leading-relaxed">
              Real-time image &amp; video optimization pipeline, Celery queues, multi-resolution thumbnails, and recycle bin management.
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-zinc-800/60 flex items-center justify-between text-[12px]">
            <span className="text-white/40">
              Savings:{' '}
              <strong className="text-emerald-400 font-mono">{hasCompressionData ? `${engineStats.savings_pct}%` : '—'}</strong>
            </span>
            <span className="inline-flex items-center gap-1 font-medium text-white group-hover:translate-x-0.5 transition-transform">
              Open Console <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </Link>

        {/* Media Portal */}
        <Link
          href="/media-portal"
          className="group relative p-5 bg-zinc-900/40 hover:bg-zinc-900/70 border border-zinc-800/60 hover:border-zinc-700/80 rounded-xl cursor-pointer transition-all duration-200 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-zinc-800/60 border border-zinc-700/40 rounded-lg">
                <Film className="w-4 h-4 text-white" />
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-md border border-zinc-700/40 bg-zinc-800/40 text-white">
                {liveUploadsCount !== null ? `${liveUploadsCount} Ready` : 'Uploads'}
              </span>
            </div>

            <h2 className="text-[15px] font-semibold text-white mb-1.5">Media Portal</h2>
            <p className="text-[12px] text-white/60 leading-relaxed">
              Upload and optimize images, configure thumbnails, and download photos or packaged ZIPs.
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-zinc-800/60 flex items-center justify-end text-[12px]">
            <span className="inline-flex items-center gap-1 font-medium text-white group-hover:translate-x-0.5 transition-transform">
              Open Portal <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </Link>

        {/* Service Payments */}
        <Link
          href="/service-payments"
          className="group relative p-5 bg-zinc-900/40 hover:bg-zinc-900/70 border border-zinc-800/60 hover:border-zinc-700/80 rounded-xl cursor-pointer transition-all duration-200 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-zinc-800/60 border border-zinc-700/40 rounded-lg">
                <CreditCard className="w-4 h-4 text-white" />
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-md border border-zinc-700/40 bg-zinc-800/40 text-white">
                {activeCount !== null ? `${activeCount} Active` : 'Subscriptions'}
              </span>
            </div>

            <h2 className="text-[15px] font-semibold text-white mb-1.5">Service Payments</h2>
            <p className="text-[12px] text-white/60 leading-relaxed">
              Track recurring cloud vendor subscriptions, infrastructure billing cycles, owners, and cancellation timelines.
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-zinc-800/60 flex items-center justify-between text-[12px]">
            <span className="text-white/40 font-mono">
              {monthlySpendLabel ? `${monthlySpendLabel}/mo` : '—'}
            </span>
            <span className="inline-flex items-center gap-1 font-medium text-white group-hover:translate-x-0.5 transition-transform">
              View Services <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </Link>

        {/* Tech Documentation */}
        <Link
          href="/tech-docs"
          className="group relative p-5 bg-zinc-900/40 hover:bg-zinc-900/70 border border-zinc-800/60 hover:border-zinc-700/80 rounded-xl cursor-pointer transition-all duration-200 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-zinc-800/60 border border-zinc-700/40 rounded-lg">
                <BookOpen className="w-4 h-4 text-white" />
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-md border border-zinc-700/40 bg-zinc-800/40 text-white">
                {docs.length > 0 ? `${docs.length} Docs` : 'Docs'}
              </span>
            </div>

            <h2 className="text-[15px] font-semibold text-white mb-1.5">Tech Documentation</h2>
            <p className="text-[12px] text-white/60 leading-relaxed">
              Internal architecture guides, data model references, runbooks, and API documentation with live Mermaid diagrams.
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-zinc-800/60 flex items-center justify-end text-[12px]">
            <span className="inline-flex items-center gap-1 font-medium text-white group-hover:translate-x-0.5 transition-transform">
              View Docs <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </Link>

        {/* Services Status */}
        <a
          href="https://status.travingat.com"
          target="_blank"
          rel="noopener noreferrer"
          className="group relative p-5 bg-zinc-900/40 hover:bg-zinc-900/70 border border-zinc-800/60 hover:border-zinc-700/80 rounded-xl cursor-pointer transition-all duration-200 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-zinc-800/60 border border-zinc-700/40 rounded-lg">
                <Activity className="w-4 h-4 text-white" />
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-md border border-zinc-700/40 bg-zinc-800/40 text-white flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Live
              </span>
            </div>

            <h2 className="text-[15px] font-semibold text-white mb-1.5">Services Status</h2>
            <p className="text-[12px] text-white/60 leading-relaxed">
              Real-time platform health, uptime checks, maintenance schedules, and active incident updates across all services.
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-zinc-800/60 flex items-center justify-between text-[12px]">
            <span className="text-white/30 font-mono text-[11px]">status.travingat.com</span>
            <span className="inline-flex items-center gap-1 font-medium text-white group-hover:translate-x-0.5 transition-transform">
              Open <ExternalLink className="w-3 h-3" />
            </span>
          </div>
        </a>

        {/* Design System: the Storybook parts library, behind the same sign-in as devportal */}
        <a
          href={process.env.NEXT_PUBLIC_DESIGN_SYSTEM_URL || "https://design.travingat.com"}
          target="_blank"
          rel="noopener noreferrer"
          className="group relative p-5 bg-zinc-900/40 hover:bg-zinc-900/70 border border-zinc-800/60 hover:border-zinc-700/80 rounded-xl cursor-pointer transition-all duration-200 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-zinc-800/60 border border-zinc-700/40 rounded-lg">
                <Palette className="w-4 h-4 text-white" />
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-md border border-zinc-700/40 bg-zinc-800/40 text-white">
                Storybook
              </span>
            </div>

            <h2 className="text-[15px] font-semibold text-white mb-1.5">Design System</h2>
            <p className="text-[12px] text-white/60 leading-relaxed">
              Every primitive, component and screen for the website and the app, reviewed in Storybook. Same sign-in as devportal.
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-zinc-800/60 flex items-center justify-between text-[12px]">
            <span className="text-white/30 font-mono text-[11px]">design.travingat.com</span>
            <span className="inline-flex items-center gap-1 font-medium text-white group-hover:translate-x-0.5 transition-transform">
              View <ExternalLink className="w-3 h-3" />
            </span>
          </div>
        </a>

        {/* Framer Components */}
        <Link
          href="/framer-components"
          className="group relative p-5 bg-zinc-900/40 hover:bg-zinc-900/70 border border-zinc-800/60 hover:border-zinc-700/80 rounded-xl cursor-pointer transition-all duration-200 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-zinc-800/60 border border-zinc-700/40 rounded-lg">
                <Component className="w-4 h-4 text-white" />
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-md border border-zinc-700/40 bg-zinc-800/40 text-white">
                {FRAMER_COMPONENTS.length} Components
              </span>
            </div>

            <h2 className="text-[15px] font-semibold text-white mb-1.5">Framer Components</h2>
            <p className="text-[12px] text-white/60 leading-relaxed">
              Live previews of the Framer code components from the landing app, with a one-click .tsx download for each.
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-zinc-800/60 flex items-center justify-end text-[12px]">
            <span className="inline-flex items-center gap-1 font-medium text-white group-hover:translate-x-0.5 transition-transform">
              View Components <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </Link>

        {/* Observability */}
        <a
          href="https://grafana.travingat.com"
          target="_blank"
          rel="noopener noreferrer"
          className="group relative p-5 bg-zinc-900/40 hover:bg-zinc-900/70 border border-zinc-800/60 hover:border-zinc-700/80 rounded-xl cursor-pointer transition-all duration-200 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-zinc-800/60 border border-zinc-700/40 rounded-lg">
                <Gauge className="w-4 h-4 text-white" />
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-md border border-zinc-700/40 bg-zinc-800/40 text-white">
                Grafana
              </span>
            </div>

            <h2 className="text-[15px] font-semibold text-white mb-1.5">Observability</h2>
            <p className="text-[12px] text-white/60 leading-relaxed">
              Performance dashboards, system resource metrics, query throughput, and infrastructure telemetry.
            </p>
          </div>

          <div className="mt-5 pt-4 border-t border-zinc-800/60 flex items-center justify-between text-[12px]">
            <span className="text-white/30 font-mono text-[11px]">grafana.travingat.com</span>
            <span className="inline-flex items-center gap-1 font-medium text-white group-hover:translate-x-0.5 transition-transform">
              Open <ExternalLink className="w-3 h-3" />
            </span>
          </div>
        </a>

      </div>
    </div>
  );
}
