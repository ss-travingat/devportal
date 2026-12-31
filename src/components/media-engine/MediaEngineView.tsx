'use client';

import React, { useState, useCallback } from 'react';
import { keepPreviousData, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  EngineStats,
  EngineJob,
  EngineAsset,
  BenchmarkData,
  OrphanScanResult,
} from '@/types/media';
import MediaMetricsCards from './MediaMetricsCards';
import MediaQueueTab from './MediaQueueTab';
import MediaAssetsTab from './MediaAssetsTab';
import MediaRecycleBinTab from './MediaRecycleBinTab';
import MediaOrphansTab from './MediaOrphansTab';
import MediaBenchmarksTab from './MediaBenchmarksTab';
import MediaJobDetailDrawer from './MediaJobDetailDrawer';
import MediaTestUploadModal from './MediaTestUploadModal';
import MediaEnvToggle, { MediaEnvBanner, useMediaEnv } from './MediaEnvToggle';
import {
  Cpu,
  Layers,
  Sparkles,
  RefreshCw,
  Trash2,
  Gauge,
  Upload,
  AlertCircle,
  CheckCircle2,
  Clock,
  Radio,
} from 'lucide-react';

/**
 * The JSON of a Media Engine call. When the backend can't be reached, the API routes answer
 * zeros and empty lists marked `is_offline`: that is an error here, never real numbers.
 */
async function readJson(res: Response, fallback: string) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `${fallback} (${res.status})`);
  if (data.is_offline) throw new Error("The backend can't be reached.");
  return data;
}

type TabKey = 'queue' | 'assets' | 'recycle' | 'orphans' | 'benchmarks';

export default function MediaEngineView() {
  const queryClient = useQueryClient();
  const mediaEnv = useMediaEnv();

  // Active top tab
  const [activeTab, setActiveTab] = useState<TabKey>('queue');

  // Queue state
  const [queuePage, setQueuePage] = useState(1);
  const [queueStatusFilter, setQueueStatusFilter] = useState('');
  const [queueJobTypeFilter, setQueueJobTypeFilter] = useState('');
  const [queueSearch, setQueueSearch] = useState('');
  const [queueSort, setQueueSort] = useState('');

  // Assets state
  const [assetsPage, setAssetsPage] = useState(1);
  const [assetsTypeFilter, setAssetsTypeFilter] = useState('');
  const [assetsStatusFilter, setAssetsStatusFilter] = useState('');
  const [assetsSearch, setAssetsSearch] = useState('');
  const [assetsSort, setAssetsSort] = useState('-created_at');

  // Recycle bin state
  const [recyclePage, setRecyclePage] = useState(1);

  // Orphans state
  const [orphanResult, setOrphanResult] = useState<OrphanScanResult | null>(null);

  // Auto-sync polling mode: 'live' (every 3 to 6 s), 'normal' (every 15 s), 'off'
  const [syncMode, setSyncMode] = useState<'live' | 'normal' | 'off'>('live');

  // Notification toast
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  // Selected asset / job for Drawer Inspector
  const [selectedAsset, setSelectedAsset] = useState<EngineAsset | null>(null);
  const [selectedJob, setSelectedJob] = useState<EngineJob | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Test upload modal
  const [isTestUploadOpen, setIsTestUploadOpen] = useState(false);

  // Action loading states
  const [retryingJobId, setRetryingJobId] = useState<string | null>(null);
  const [deletingJobId, setDeletingJobId] = useState<string | null>(null);
  const [reprocessingId, setReprocessingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  // ── 1. Query: Stats ─────────────────────────────────────────────
  const {
    data: stats,
    isLoading: isStatsLoading,
    isError: isStatsError,
    error: statsError,
    refetch: refetchStats,
  } = useQuery<EngineStats>({
    queryKey: ['media-engine', 'stats'],
    queryFn: async () => {
      return readJson(await fetch('/api/media-engine/stats'), 'Failed to load stats');
    },
    refetchInterval: syncMode === 'live' ? 5000 : syncMode === 'normal' ? 15000 : false,
  });

  // ── 2. Query: Queue ─────────────────────────────────────────────
  const hasProcessingJobs =
    (stats?.job_counts?.processing || 0) > 0 || (stats?.job_counts?.pending || 0) > 0;

  const queueRefetchInterval =
    syncMode === 'off'
      ? false
      : syncMode === 'live'
        ? hasProcessingJobs
          ? 3000
          : 6000
        : 15000;

  const {
    data: queueData,
    isLoading: isQueueLoading,
    isError: isQueueError,
    error: queueError,
    refetch: refetchQueue,
  } = useQuery({
    queryKey: [
      'media-engine',
      'queue',
      queuePage,
      queueStatusFilter,
      queueJobTypeFilter,
      queueSearch,
      queueSort,
    ],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set('page', String(queuePage));
      params.set('page_size', '20');
      if (queueStatusFilter) params.set('status', queueStatusFilter);
      if (queueJobTypeFilter) params.set('job_type', queueJobTypeFilter);
      if (queueSearch) params.set('search', queueSearch);
      if (queueSort) params.set('ordering', queueSort);

      return readJson(await fetch(`/api/media-engine/queue?${params.toString()}`), 'Failed to load queue');
    },
    refetchInterval: queueRefetchInterval,
  });

  const jobs: EngineJob[] = Array.isArray(queueData)
    ? queueData
    : queueData?.results || [];
  const queueTotalCount: number =
    typeof queueData?.count === 'number' ? queueData.count : jobs.length;

  // ── 3. Query: Assets ────────────────────────────────────────────
  const {
    data: assetsData,
    isLoading: isAssetsLoading,
    isError: isAssetsError,
    error: assetsError,
    refetch: refetchAssets,
  } = useQuery({
    queryKey: [
      'media-engine',
      'assets',
      assetsPage,
      assetsTypeFilter,
      assetsStatusFilter,
      assetsSearch,
      assetsSort,
    ],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set('page', String(assetsPage));
      params.set('page_size', '20');
      if (assetsTypeFilter) params.set('media_type', assetsTypeFilter);
      if (assetsStatusFilter) params.set('status', assetsStatusFilter);
      if (assetsSearch) params.set('search', assetsSearch);
      params.set('ordering', assetsSort);

      return readJson(await fetch(`/api/media-engine/assets?${params.toString()}`), 'Failed to load assets');
    },
  });

  const assets: EngineAsset[] = Array.isArray(assetsData)
    ? assetsData
    : assetsData?.results || [];
  const assetsTotalCount: number =
    typeof assetsData?.count === 'number' ? assetsData.count : assets.length;

  // ── 4. Query: Recycle Bin ───────────────────────────────────────
  const {
    data: recycleData,
    isLoading: isRecycleLoading,
    isError: isRecycleError,
    error: recycleError,
    refetch: refetchRecycle,
  } = useQuery({
    queryKey: ['media-engine', 'recycle-bin', recyclePage],
    queryFn: async () =>
      readJson(
        await fetch(`/api/media-engine/recycle-bin?page=${recyclePage}&page_size=20`),
        'Failed to load recycle bin'
      ),
    placeholderData: keepPreviousData,
  });

  const recycleItems: EngineAsset[] = Array.isArray(recycleData)
    ? recycleData
    : recycleData?.results || [];
  const recycleTotalCount: number =
    typeof recycleData?.count === 'number' ? recycleData.count : recycleItems.length;

  // ── 5. Query: Benchmarks ────────────────────────────────────────
  const {
    data: benchmarksData,
    isLoading: isBenchmarksLoading,
    isError: isBenchmarksError,
    error: benchmarksError,
    refetch: refetchBenchmarks,
  } = useQuery<BenchmarkData>({
    queryKey: ['media-engine', 'benchmarks'],
    queryFn: async () => {
      return readJson(await fetch('/api/media-engine/benchmarks'), 'Failed to load benchmarks');
    },
    enabled: activeTab === 'benchmarks',
  });

  // The last file of the last page is gone: that page no longer exists.
  const leaveEmptyRecyclePage = () => {
    if (recycleItems.length <= 1) setRecyclePage((p) => Math.max(1, p - 1));
  };

  // ── Mutations ───────────────────────────────────────────────────

  // Retry single job
  const retryJobMutation = useMutation({
    mutationFn: async (jobId: string) => {
      setRetryingJobId(jobId);
      const res = await fetch(`/api/media-engine/queue/${jobId}/retry`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to retry job');
      return data;
    },
    onSuccess: () => {
      showFeedback('success', 'Job successfully queued for retry.');
      queryClient.invalidateQueries({ queryKey: ['media-engine'] });
    },
    onError: (err: Error) => {
      showFeedback('error', err.message);
    },
    onSettled: () => setRetryingJobId(null),
  });

  // Retry all failed jobs
  const retryAllMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/media-engine/queue/retry-all', {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to retry all jobs');
      return data;
    },
    onSuccess: (data) => {
      showFeedback('success', data.status || 'All failed jobs queued for retry.');
      queryClient.invalidateQueries({ queryKey: ['media-engine'] });
    },
    onError: (err: Error) => {
      showFeedback('error', err.message);
    },
  });

  // Reconcile stuck processing jobs
  const reconcileStaleMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/media-engine/queue/reconcile-stale', {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to reconcile stuck jobs');
      return data;
    },
    onSuccess: (data) => {
      showFeedback(
        'success',
        `Reconciliation complete: ${data.reconciled_success || 0} resolved to success, ${data.marked_failed || 0} timed out.`
      );
      queryClient.invalidateQueries({ queryKey: ['media-engine'] });
    },
    onError: (err: Error) => {
      showFeedback('error', err.message);
    },
  });

  // Delete single job from queue
  const deleteJobMutation = useMutation({
    mutationFn: async (jobId: string) => {
      setDeletingJobId(jobId);
      const res = await fetch(`/api/media-engine/queue/${jobId}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to delete job');
      return data;
    },
    onSuccess: () => {
      showFeedback('success', 'Job deleted from queue.');
      queryClient.invalidateQueries({ queryKey: ['media-engine'] });
      if (selectedJob && selectedJob.id === deletingJobId) {
        setIsDrawerOpen(false);
      }
    },
    onError: (err: Error) => {
      showFeedback('error', err.message);
    },
    onSettled: () => setDeletingJobId(null),
  });

  // Purge all failed jobs & 404 test artifacts
  const purgeFailedMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/media-engine/queue/purge-failed', {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to purge failed jobs');
      return data;
    },
    onSuccess: (data) => {
      showFeedback(
        'success',
        `Deleted ${data.jobs_purged || 0} failed jobs and ${data.assets_purged || 0} broken file records.`
      );
      queryClient.invalidateQueries({ queryKey: ['media-engine'] });
    },
    onError: (err: Error) => {
      showFeedback('error', err.message);
    },
  });

  // Reprocess asset
  const reprocessAssetMutation = useMutation({
    mutationFn: async (assetId: string) => {
      setReprocessingId(assetId);
      const res = await fetch(`/api/media-engine/assets/${assetId}/reprocess`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to trigger reprocess');
      return data;
    },
    onSuccess: () => {
      showFeedback('success', 'Reprocess pipeline task queued.');
      queryClient.invalidateQueries({ queryKey: ['media-engine'] });
    },
    onError: (err: Error) => {
      showFeedback('error', err.message);
    },
    onSettled: () => setReprocessingId(null),
  });

  // Soft delete asset to recycle bin
  const deleteAssetMutation = useMutation({
    mutationFn: async (assetId: string) => {
      setDeletingId(assetId);
      const res = await fetch(`/api/media-engine/assets/${assetId}`, {
        method: 'DELETE',
      });
      if (res.status === 204) return;
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to delete asset');
    },
    onSuccess: () => {
      showFeedback('success', 'Asset moved to recycle bin.');
      queryClient.invalidateQueries({ queryKey: ['media-engine'] });
      if (isDrawerOpen) setIsDrawerOpen(false);
    },
    onError: (err: Error) => {
      showFeedback('error', err.message);
    },
    onSettled: () => setDeletingId(null),
  });

  // Restore asset from recycle bin
  const restoreAssetMutation = useMutation({
    mutationFn: async (assetId: string) => {
      setRestoringId(assetId);
      const res = await fetch(`/api/media-engine/assets/${assetId}/restore`, {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to restore asset');
      return data;
    },
    onSuccess: () => {
      showFeedback('success', 'Asset restored successfully.');
      leaveEmptyRecyclePage();
      queryClient.invalidateQueries({ queryKey: ['media-engine'] });
    },
    onError: (err: Error) => {
      showFeedback('error', err.message);
    },
    onSettled: () => setRestoringId(null),
  });

  // Permanent hard delete
  const hardDeleteMutation = useMutation({
    mutationFn: async (assetId: string) => {
      setDeletingId(assetId);
      const res = await fetch(`/api/media-engine/assets/${assetId}/hard-delete`, {
        method: 'DELETE',
      });
      if (res.status === 204) return;
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to permanently delete');
    },
    onSuccess: () => {
      showFeedback('success', 'Asset and variants permanently deleted.');
      leaveEmptyRecyclePage();
      queryClient.invalidateQueries({ queryKey: ['media-engine'] });
    },
    onError: (err: Error) => {
      showFeedback('error', err.message);
    },
    onSettled: () => setDeletingId(null),
  });

  // Empty recycle bin
  const emptyRecycleBinMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/media-engine/recycle-bin', {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to empty recycle bin');
      return data;
    },
    onSuccess: (data) => {
      showFeedback('success', data.status || 'Recycle bin emptied successfully.');
      setRecyclePage(1);
      queryClient.invalidateQueries({ queryKey: ['media-engine'] });
    },
    onError: (err: Error) => {
      showFeedback('error', err.message);
    },
  });

  // ── Actions that ask first ──────────────────────────────────────
  // The question comes before the mutation, so Cancel does nothing and reports nothing.

  const server = mediaEnv === 'dev' ? 'the DEV server' : 'PRODUCTION';
  const nameOf = (assetId: string) => {
    const name = [selectedAsset, ...assets, ...recycleItems].find((a) => a?.id === assetId)?.original?.filename;
    return name ? `"${name}"` : 'this file';
  };

  const purgeFailedJobs = async () => {
    const question =
      `Delete all failed jobs on ${server}?\n\n` +
      'This removes every failed job with its logs, not only the ones on this page, and the records of broken files that have no finished version. This cannot be undone.';
    if (confirm(question)) await purgeFailedMutation.mutateAsync();
  };

  const moveToRecycleBin = async (assetId: string) => {
    const question =
      `Move ${nameOf(assetId)} to the recycle bin on ${server}?\n\n` +
      'You can restore it until it is permanently deleted from the bin.';
    if (confirm(question)) await deleteAssetMutation.mutateAsync(assetId);
  };

  /** False when the person cancelled. */
  const deletePermanently = async (assetId: string) => {
    const question =
      `Permanently delete ${nameOf(assetId)} from ${server}?\n\n` +
      'The original and every version of it are deleted from storage. This cannot be undone.';
    if (!confirm(question)) return false;
    await hardDeleteMutation.mutateAsync(assetId);
    return true;
  };

  const emptyRecycleBin = async () => {
    const question =
      `Permanently delete everything in the recycle bin on ${server} (${recycleTotalCount.toLocaleString()} files)?\n\n` +
      'Originals and every version of them are deleted from storage. This cannot be undone. Photos held by a report are kept.';
    if (confirm(question)) await emptyRecycleBinMutation.mutateAsync();
  };

  // Scan unoptimized
  const scanUnoptimizedMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/media-engine/actions/scan-unoptimized', {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to trigger unoptimized scan');
      return data;
    },
    onSuccess: () => {
      showFeedback('success', 'Background scan for unoptimized media queued.');
      queryClient.invalidateQueries({ queryKey: ['media-engine'] });
    },
    onError: (err: Error) => {
      showFeedback('error', err.message);
    },
  });

  // Scan thumbnails
  const scanThumbnailsMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/media-engine/actions/scan-missing-thumbnails', {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to trigger thumbnail scan');
      return data;
    },
    onSuccess: () => {
      showFeedback('success', 'Background scan for missing thumbnails queued.');
      queryClient.invalidateQueries({ queryKey: ['media-engine'] });
    },
    onError: (err: Error) => {
      showFeedback('error', err.message);
    },
  });

  // Scan storage orphans: queue the Celery scan on the maintenance worker, then
  // poll the cached result until a newer scan (different scannedAt) shows up.
  const scanOrphansMutation = useMutation({
    mutationFn: async () => {
      const fetchCached = async (): Promise<OrphanScanResult | null> => {
        const res = await fetch('/api/media-engine/orphans?cached_only=1');
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to read storage scan');
        return res.status === 202 || data.pending ? null : (data as OrphanScanResult);
      };

      const baseline = (await fetchCached())?.scannedAt ?? null;

      const queued = await fetch('/api/media-engine/orphans', { method: 'POST' });
      if (!queued.ok) {
        const err = await queued.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to queue storage scan');
      }

      const deadline = Date.now() + 5 * 60 * 1000;
      while (Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 3000));
        const result = await fetchCached();
        if (result && result.scannedAt !== baseline) return result;
      }
      throw new Error(
        'Storage scan did not finish within 5 minutes. Check the celery-maintenance worker.'
      );
    },
    onSuccess: (data) => {
      setOrphanResult(data);
      if (data.totalOrphaned === 0) {
        showFeedback(
          'success',
          `Storage scan clean: All ${data.totalR2.toLocaleString()} files match active references.`
        );
      } else {
        showFeedback(
          'success',
          `Found ${data.totalOrphaned} orphaned file(s) occupying ${(
            data.totalOrphanedBytes /
            1024 /
            1024
          ).toFixed(1)} MB.`
        );
      }
    },
    onError: (err: Error) => {
      showFeedback('error', err.message);
    },
  });

  // Delete storage orphans
  const deleteOrphansMutation = useMutation({
    mutationFn: async (keys: string[]) => {
      const res = await fetch('/api/media-engine/orphans', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keys }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to delete orphaned files');
      return data;
    },
    onSuccess: async (data) => {
      const skipped = data.skipped_referenced ?? 0;
      showFeedback(
        'success',
        `Deleted ${data.deleted_count ?? 0} orphaned file(s).` +
          (skipped > 0 ? ` Kept ${skipped} that became referenced since the scan.` : '')
      );
      await scanOrphansMutation.mutateAsync();
    },
    onError: (err: Error) => {
      showFeedback('error', err.message);
    },
  });

  // Handle drawer inspection
  const handleSelectJob = async (job: EngineJob) => {
    setSelectedJob(job);
    setSelectedAsset(null);
    setIsDrawerOpen(true);

    if (job.media_id) {
      try {
        const res = await fetch(`/api/media-engine/assets/${job.media_id}`);
        if (res.ok) {
          const assetData = await res.json();
          setSelectedAsset(assetData);
        }
      } catch {
        // Keep job details
      }
    }
  };

  const handleSelectAsset = (asset: EngineAsset) => {
    setSelectedAsset(asset);
    setSelectedJob(asset.jobs?.[0] || null);
    setIsDrawerOpen(true);
  };

  // What the open tab shows, and whether it could be loaded. Storage cleanup reports its own errors.
  const tabQueries: Partial<
    Record<TabKey, { failed: boolean; hasData: boolean; error: Error | null; refetch: () => unknown }>
  > = {
    queue: { failed: isQueueError, hasData: !!queueData, error: queueError, refetch: refetchQueue },
    assets: { failed: isAssetsError, hasData: !!assetsData, error: assetsError, refetch: refetchAssets },
    recycle: { failed: isRecycleError, hasData: !!recycleData, error: recycleError, refetch: refetchRecycle },
    benchmarks: {
      failed: isBenchmarksError,
      hasData: !!benchmarksData,
      error: benchmarksError,
      refetch: refetchBenchmarks,
    },
  };
  const tab = tabQueries[activeTab];
  const tabFailed = !!tab?.failed && !tab.hasData;
  const unavailable = tab?.failed ? tab : isStatsError ? { error: statsError, hasData: !!stats } : null;

  return (
    <div className="space-y-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full" >
      <MediaEnvBanner />
      {/* Top Banner & Control Center */}
      < div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-zinc-800" >
        <div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
              <span className="p-2 bg-blue-500/10 border border-blue-500/20 rounded-lg text-blue-400 inline-flex">
                <Cpu className="w-5 h-5" />
              </span>
              <span>Media Engine</span>
            </h1>

            {/* Live Sync Status Pill */}
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-zinc-900 border border-zinc-800">
              <span
                className={`w-2 h-2 rounded-full ${syncMode === 'live'
                  ? 'bg-emerald-400 animate-pulse'
                  : syncMode === 'normal'
                    ? 'bg-blue-400'
                    : 'bg-zinc-600'
                  }`}
              />
              <span className="text-zinc-300">
                {syncMode === 'live'
                  ? 'Live Auto-Sync'
                  : syncMode === 'normal'
                    ? 'Sync (15s)'
                    : 'Paused'}
              </span>

              {/* Toggle sync modes */}
              <button
                type="button"
                onClick={() =>
                  setSyncMode((prev) =>
                    prev === 'live' ? 'normal' : prev === 'normal' ? 'off' : 'live'
                  )
                }
                className="text-[10px] text-zinc-500 hover:text-white underline ml-1 cursor-pointer"
              >
                Change
              </button>
            </div>
          </div>
          <p className="text-sm text-zinc-400 mt-1.5">
            {mediaEnv === 'dev' ? 'Dev server' : 'Production'} image & video optimization pipeline, Celery background queues, and variant storage analytics.
          </p>
        </div>

          {/* Global Toolbar Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            <MediaEnvToggle />
            <button
              type="button"
              onClick={() => {
                setActiveTab('orphans');
                scanOrphansMutation.mutate();
              }}
              disabled={scanOrphansMutation.isPending}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white text-xs font-medium transition-colors cursor-pointer disabled:opacity-50"
              title="Scan R2 storage for unreferenced media assets"
            >
              <Sparkles className={`w-3.5 h-3.5 text-amber-400 ${scanOrphansMutation.isPending ? 'animate-spin' : ''}`} />
              <span>{scanOrphansMutation.isPending ? 'Scanning...' : 'Scan Orphans'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsTestUploadOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-lg shadow-blue-600/20 transition-all cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Test Pipeline</span>
            </button>

            <button
              type="button"
              onClick={() => queryClient.invalidateQueries({ queryKey: ['media-engine'] })}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white text-xs font-medium transition-colors cursor-pointer"
              title="Refresh all data"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div >
        </div >

        {/* Toast Feedback */}
        {
          feedback && (
            <div
              className={`p-4 rounded-xl border flex items-center justify-between gap-3 text-xs font-medium animate-in fade-in slide-in-from-top-2 ${feedback.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
                : 'bg-red-500/10 border-red-500/20 text-red-300'
                }`}
            >
              <div className="flex items-center gap-2">
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span>{feedback.message}</span>
              </div>
              <button
                onClick={() => setFeedback(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )
        }

        {/* Backend Communication Error Banner */}
        {
          unavailable && (
            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-200 flex items-center justify-between text-sm">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
                <div>
                  <p className="font-semibold text-red-100">Media Engine Backend Unavailable</p>
                  <p className="text-xs text-red-300/80">
                    {unavailable.error?.message || "The backend can't be reached."}{' '}
                    {unavailable.hasData ? 'The numbers below may be out of date.' : 'Nothing is shown below until it answers.'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  refetchStats();
                  tabQueries[activeTab]?.refetch();
                }}
                className="px-3 py-1.5 bg-red-500/20 hover:bg-red-500/30 text-red-200 rounded-lg text-xs font-semibold transition"
              >
                Retry Connection
              </button>
            </div>
          )
        }

        {/* Metrics Cards */}
        {(stats || isStatsLoading) && <MediaMetricsCards stats={stats || null} loading={isStatsLoading} />}

        {/* Main Navigation Tabs */}
        <div className="space-y-6">
          <div className="border-b border-zinc-800 flex items-center justify-between">
            <div className="flex items-center gap-2 overflow-x-auto pb-px min-w-0 max-w-full [&>button]:shrink-0 [&>button]:whitespace-nowrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                onClick={() => setActiveTab('queue')}
                className={`inline-flex items-center gap-2 py-3 px-4 border-b-2 text-xs font-semibold transition-all cursor-pointer ${activeTab === 'queue'
                  ? 'border-blue-500 text-white bg-blue-500/5'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
                  }`}
              >
                <Cpu className="w-4 h-4" />
                <span>Processing Queue</span>
                {(stats?.job_counts?.processing || 0) > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-blue-500 text-white text-[10px] font-bold animate-pulse">
                    {stats?.job_counts?.processing}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab('assets')}
                className={`inline-flex items-center gap-2 py-3 px-4 border-b-2 text-xs font-semibold transition-all cursor-pointer ${activeTab === 'assets'
                  ? 'border-blue-500 text-white bg-blue-500/5'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
                  }`}
              >
                <Layers className="w-4 h-4" />
                <span>Media Library</span>
                <span className="text-[11px] font-mono text-zinc-500">
                  {stats && `(${stats.total_media.toLocaleString()})`}
                </span>
              </button>

              <button
                onClick={() => setActiveTab('recycle')}
                className={`inline-flex items-center gap-2 py-3 px-4 border-b-2 text-xs font-semibold transition-all cursor-pointer ${activeTab === 'recycle'
                  ? 'border-red-500 text-red-300 bg-red-500/5'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
                  }`}
              >
                <Trash2 className="w-4 h-4" />
                <span>Recycle Bin</span>
                {recycleTotalCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-red-500/20 border border-red-500/30 text-red-300 text-[10px] font-bold">
                    {recycleTotalCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab('orphans')}
                className={`inline-flex items-center gap-2 py-3 px-4 border-b-2 text-xs font-semibold transition-all cursor-pointer ${activeTab === 'orphans'
                  ? 'border-amber-500 text-amber-300 bg-amber-500/5'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
                  }`}
              >
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>Scan Orphans</span>
                {orphanResult && orphanResult.totalOrphaned > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-amber-500/20 border border-amber-500/30 text-amber-300 text-[10px] font-bold">
                    {orphanResult.totalOrphaned}
                  </span>
                )}
              </button>

              <button
                onClick={() => setActiveTab('benchmarks')}
                className={`inline-flex items-center gap-2 py-3 px-4 border-b-2 text-xs font-semibold transition-all cursor-pointer ${activeTab === 'benchmarks'
                  ? 'border-blue-500 text-white bg-blue-500/5'
                  : 'border-transparent text-zinc-400 hover:text-zinc-200'
                  }`}
              >
                <Gauge className="w-4 h-4" />
                <span>Benchmarks & Diagnostics</span>
              </button>
            </div>
          </div>

          {/* Tab Content Panes */}
          {activeTab === 'queue' && !tabFailed && (
            <MediaQueueTab
              jobs={jobs}
              loading={isQueueLoading}
              totalCount={queueTotalCount}
              page={queuePage}
              pageSize={20}
              onPageChange={setQueuePage}
              statusFilter={queueStatusFilter}
              onStatusFilterChange={(s) => {
                setQueueStatusFilter(s);
                setQueuePage(1);
              }}
              jobTypeFilter={queueJobTypeFilter}
              onJobTypeFilterChange={(t) => {
                setQueueJobTypeFilter(t);
                setQueuePage(1);
              }}
              sortOrder={queueSort}
              onSortOrderChange={(o) => {
                setQueueSort(o);
                setQueuePage(1);
              }}
              searchQuery={queueSearch}
              onSearchChange={(q) => {
                setQueueSearch(q);
                setQueuePage(1);
              }}
              onRetryJob={async (jobId) => {
                await retryJobMutation.mutateAsync(jobId);
              }}
              onRetryAll={async () => {
                await retryAllMutation.mutateAsync();
              }}
              onReconcileStale={async () => {
                await reconcileStaleMutation.mutateAsync();
              }}
              isReconcilingStale={reconcileStaleMutation.isPending}
              onPurgeFailed={purgeFailedJobs}
              isPurgingFailed={purgeFailedMutation.isPending}
              onDeleteJob={async (jobId) => {
                await deleteJobMutation.mutateAsync(jobId);
              }}
              deletingJobId={deletingJobId}
              onSelectJob={handleSelectJob}
              isRetryingAll={retryAllMutation.isPending}
              retryingJobId={retryingJobId}
            />
          )}

          {activeTab === 'assets' && !tabFailed && (
            <MediaAssetsTab
              assets={assets}
              loading={isAssetsLoading}
              totalCount={assetsTotalCount}
              page={assetsPage}
              pageSize={20}
              onPageChange={setAssetsPage}
              mediaTypeFilter={assetsTypeFilter}
              onMediaTypeFilterChange={(t) => {
                setAssetsTypeFilter(t);
                setAssetsPage(1);
              }}
              statusFilter={assetsStatusFilter}
              onStatusFilterChange={(s) => {
                setAssetsStatusFilter(s);
                setAssetsPage(1);
              }}
              sortOrder={assetsSort}
              onSortOrderChange={(o) => {
                setAssetsSort(o);
                setAssetsPage(1);
              }}
              searchQuery={assetsSearch}
              onSearchChange={(q) => {
                setAssetsSearch(q);
                setAssetsPage(1);
              }}
              onSelectAsset={handleSelectAsset}
              onDeleteAsset={moveToRecycleBin}
              onReprocessAsset={async (id) => {
                await reprocessAssetMutation.mutateAsync(id);
              }}
              reprocessingId={reprocessingId}
              deletingId={deletingId}
            />
          )}

          {activeTab === 'recycle' && !tabFailed && (
            <MediaRecycleBinTab
              items={recycleItems}
              loading={isRecycleLoading}
              totalCount={recycleTotalCount}
              page={recyclePage}
              pageSize={20}
              onPageChange={setRecyclePage}
              onRestore={async (id) => {
                await restoreAssetMutation.mutateAsync(id);
              }}
              onHardDelete={async (id) => {
                await deletePermanently(id);
              }}
              onEmptyRecycleBin={emptyRecycleBin}
              restoringId={restoringId}
              deletingId={deletingId}
              isEmptying={emptyRecycleBinMutation.isPending}
            />
          )}

          {activeTab === 'orphans' && (
            <MediaOrphansTab
              result={orphanResult}
              loading={scanOrphansMutation.isPending}
              deleting={deleteOrphansMutation.isPending}
              onScan={() => scanOrphansMutation.mutate()}
              onDelete={async (keys) => {
                await deleteOrphansMutation.mutateAsync(keys);
              }}
            />
          )}

          {activeTab === 'benchmarks' && !tabFailed && (
            <MediaBenchmarksTab
              data={benchmarksData || null}
              loading={isBenchmarksLoading}
              onScanUnoptimized={async () => {
                await scanUnoptimizedMutation.mutateAsync();
              }}
              onScanThumbnails={async () => {
                await scanThumbnailsMutation.mutateAsync();
              }}
              isScanningUnoptimized={scanUnoptimizedMutation.isPending}
              isScanningThumbnails={scanThumbnailsMutation.isPending}
            />
          )}
        </div>

        {/* Drawer Inspector */}
        <MediaJobDetailDrawer
          asset={selectedAsset}
          job={selectedJob}
          isOpen={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
          onRetryJob={async (jobId) => {
            await retryJobMutation.mutateAsync(jobId);
          }}
          onReprocessAsset={async (assetId) => {
            await reprocessAssetMutation.mutateAsync(assetId);
          }}
          onHardDeleteAsset={async (assetId) => {
            if (await deletePermanently(assetId)) setIsDrawerOpen(false);
          }}
          isRetrying={retryJobMutation.isPending}
          isReprocessing={reprocessAssetMutation.isPending}
        />

        {/* Test Upload Modal */}
        <MediaTestUploadModal
          isOpen={isTestUploadOpen}
          onClose={() => setIsTestUploadOpen(false)}
          onUploadSuccess={(assetId) => {
            showFeedback('success', `Created asset ${assetId}. Optimization queued.`);
            queryClient.invalidateQueries({ queryKey: ['media-engine'] });
            setActiveTab('queue');
          }}
        />
      </div >
      );
}
