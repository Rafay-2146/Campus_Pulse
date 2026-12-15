import { useEffect, useState } from 'react';
import { AlertCircle, Search } from 'lucide-react';
import type { ActivityLogItem, ReportItem } from '../types';
import { PriorityText, StatusText } from './StatusText';

interface TrackReportViewProps {
  initialTrackingId: string | null;
  availableReports: ReportItem[];
}

export function TrackReportView({
  initialTrackingId,
  availableReports,
}: TrackReportViewProps) {
  const [queryId, setQueryId] = useState(
    initialTrackingId ?? availableReports[0]?.trackingId ?? 'CP-2026-1001',
  );
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<{
    report: ReportItem;
    activities: ActivityLogItem[];
  } | null>(null);

  async function lookupTrackingId(targetId: string) {
    const cleaned = targetId.trim();
    if (!cleaned) {
      setErrorMsg('Please enter a tracking ID such as CP-2026-1001.');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/reports/track/${encodeURIComponent(cleaned)}`,
      );
      const payload = await res.json();
      if (!res.ok) {
        setResult(null);
        setErrorMsg(payload.error || 'Report not found.');
        return;
      }
      setResult(payload);
    } catch {
      setErrorMsg('Unable to reach server while looking up tracking ID.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const target = initialTrackingId ?? availableReports[0]?.trackingId;
    if (target) {
      setQueryId(target);
      void lookupTrackingId(target);
    }
  }, [initialTrackingId]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void lookupTrackingId(queryId);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          Track Report Status & History
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Enter any CampusPulse tracking ID to view live resolution status,
          explainable priority score, assigned coordinator, and activity log.
        </p>
      </div>

      {/* Lookup Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <label htmlFor="tracking-lookup-input" className="sr-only">
              Tracking ID
            </label>
            <input
              id="tracking-lookup-input"
              type="text"
              value={queryId}
              onChange={(e) => setQueryId(e.target.value)}
              placeholder="Enter Tracking ID (e.g., CP-2026-1001)"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span>{loading ? 'Searching...' : 'Look Up Report'}</span>
          </button>
        </form>

        {availableReports.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>Recent Tracking IDs:</span>
            {availableReports.slice(0, 5).map((r) => (
              <button
                key={r.trackingId}
                type="button"
                onClick={() => {
                  setQueryId(r.trackingId);
                  void lookupTrackingId(r.trackingId);
                }}
                className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 font-mono text-slate-800 transition-colors cursor-pointer"
              >
                {r.trackingId}
              </button>
            ))}
          </div>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Report Details */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-900">
                    {result.report.trackingId}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{result.report.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Submitted {new Date(result.report.createdAt).toLocaleString()}
                  </span>
                </div>
                <h2 className="text-xl font-bold text-slate-900">
                  {result.report.title}
                </h2>
              </div>
              <StatusText status={result.report.status} />
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">
              {result.report.description}
            </p>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Campus Location</dt>
                <dd className="font-medium text-slate-900 mt-0.5">
                  {result.report.location}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">People Affected</dt>
                <dd className="font-mono font-medium text-slate-900 mt-0.5 tabular-nums">
                  {result.report.affectedCount} people · Severity:{' '}
                  {result.report.severity}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Assigned Department</dt>
                <dd className="font-medium text-slate-900 mt-0.5">
                  {result.report.assignedDepartment ?? 'Pending Triage'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Assigned Coordinator</dt>
                <dd className="font-medium text-slate-900 mt-0.5">
                  {result.report.assignedCoordinatorName
                    ? `${result.report.assignedCoordinatorName} (${result.report.assignedCoordinatorRole})`
                    : 'Unassigned'}
                </dd>
              </div>
            </dl>

            {/* Explainable Priority Breakdown */}
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700">
                  Explainable Priority Breakdown
                </span>
                <PriorityText score={result.report.priorityScore} />
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="bg-slate-50 rounded-lg p-2.5">
                  <p className="text-slate-500">Severity Base</p>
                  <p className="font-mono font-semibold text-slate-900">
                    +{result.report.priorityBreakdown.severityPoints} pts
                  </p>
                </div>
                <div className="bg-slate-50 rounded-lg p-2.5">
                  <p className="text-slate-500">Affected Scale</p>
                  <p className="font-mono font-semibold text-slate-900">
                    +{result.report.priorityBreakdown.affectedPoints} pts
                  </p>
                </div>
                <div className="bg-slate-50 rounded-lg p-2.5">
                  <p className="text-slate-500">Safety Keywords</p>
                  <p className="font-mono font-semibold text-slate-900">
                    +{result.report.priorityBreakdown.safetyPoints} pts
                  </p>
                </div>
              </div>
              {result.report.duplicateOfTrackingId && (
                <p className="text-xs text-amber-800 pt-1">
                  Duplicate check noted {result.report.similarityScore}% similarity
                  with{' '}
                  <button
                    type="button"
                    onClick={() => {
                      const target = result.report.duplicateOfTrackingId!;
                      setQueryId(target);
                      void lookupTrackingId(target);
                    }}
                    className="font-mono font-semibold underline cursor-pointer"
                  >
                    {result.report.duplicateOfTrackingId}
                  </button>
                  .
                </p>
              )}
            </div>
          </section>

          {/* Activity History */}
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Activity History
              </h2>
              <p className="text-xs text-slate-500">
                Chronological status transitions and coordinator updates
              </p>
            </div>

            {result.activities.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">
                No activity logs recorded yet.
              </p>
            ) : (
              <ol className="divide-y divide-slate-100">
                {result.activities.map((act) => (
                  <li key={act.id} className="py-3 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900">
                        {act.previousStatus
                          ? `${act.previousStatus} → ${act.newStatus}`
                          : act.newStatus}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {new Date(act.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">
                      {act.note}
                    </p>
                    <p className="text-xs text-slate-500">
                      Updated by {act.actorName} ({act.actorRole})
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
