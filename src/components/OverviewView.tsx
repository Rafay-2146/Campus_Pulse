import { ArrowRight, BarChart3, Clock, ShieldCheck, Users } from 'lucide-react';
import type { AppView, BootstrapPayload } from '../types';
import { PriorityText, StatusText } from './StatusText';

interface OverviewViewProps {
  data: BootstrapPayload;
  onNavigate: (view: AppView) => void;
  onTrackReport: (trackingId: string) => void;
}

export function OverviewView({
  data,
  onNavigate,
  onTrackReport,
}: OverviewViewProps) {
  const { insights, coordinatorsProgress, rulebookChecks, recentActivities } = data;
  const activeCount =
    insights.openCount + insights.inProgressCount + insights.underReviewCount;

  const totalCoordTasks = coordinatorsProgress.reduce(
    (sum, c) => sum + c.totalTasks,
    0,
  );
  const completedCoordTasks = coordinatorsProgress.reduce(
    (sum, c) => sum + c.tasksCompleted,
    0,
  );

  const maxCategoryCount = Math.max(
    1,
    ...insights.categoryBreakdown.map((c) => c.count),
  );

  return (
    <div className="space-y-8">
      {/* Focused Hero Header */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 md:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="max-w-2xl space-y-2.5">
          <p className="text-xs font-medium text-teal-700 tracking-wide">
            University Campus Operations Platform
          </p>
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight text-balance">
            Campus issue intelligence, live tracking, and coordinator accountability
          </h1>
          <p className="text-sm md:text-base text-slate-600 leading-relaxed">
            Students submit and track campus incidents with transparent rule-based
            classification, explainable priority scoring, and duplicate detection.
            Coordinators track projects managed, tasks completed, and campus
            operations against live PostgreSQL records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('report')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Report Campus Issue</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('track')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Track by ID</span>
          </button>
        </div>
      </section>

      {/* 4-Column KPI Strip */}
      <section
        aria-label="Campus pulse key metrics"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Reports Logged</span>
            <BarChart3 className="w-4 h-4 text-slate-400" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {insights.totalReports}
          </p>
          <p className="text-xs text-slate-500 tabular-nums">
            {insights.resolvedCount} resolved · {activeCount} active
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>High-Priority Queue</span>
            <Clock className="w-4 h-4 text-rose-600" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {insights.highPriorityUnresolved.length}
          </p>
          <p className="text-xs text-slate-500">
            Unresolved reports scored 65+
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Avg Resolution Time</span>
            <Clock className="w-4 h-4 text-teal-700" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {insights.avgResolutionHours !== null
              ? `${insights.avgResolutionHours} hrs`
              : 'Pending'}
          </p>
          <p className="text-xs text-slate-500">
            Computed from resolved timestamps
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Coordinator Tasks Done</span>
            <ShieldCheck className="w-4 h-4 text-teal-700" aria-hidden="true" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {completedCoordTasks}/{totalCoordTasks}
          </p>
          <p className="text-xs text-slate-500">
            {rulebookChecks.filter((c) => c.isCompleted).length}/
            {rulebookChecks.length} operational checks verified
          </p>
        </div>
      </section>

      {/* Main Analytics Split: Unresolved High-Priority Queue + Category Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Unresolved High-Priority Queue
              </h2>
              <p className="text-xs text-slate-500">
                Ranked by deterministic severity, affected count, and hazard score
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Manage in Console
            </button>
          </div>

          {insights.highPriorityUnresolved.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg">
              <p className="text-sm font-medium text-slate-700">
                No unresolved high-priority incidents
              </p>
              <p className="text-xs text-slate-500 mt-1">
                All reports scoring 65 or higher have been resolved.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {insights.highPriorityUnresolved.map((item) => (
                <div
                  key={item.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-800">
                        {item.trackingId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.location}</span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {item.title}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 pt-0.5">
                      <PriorityText score={item.priorityScore} />
                      <StatusText status={item.status} />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTrackReport(item.trackingId)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-center"
                  >
                    Inspect Report
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Category & Location Trends
            </h2>
            <p className="text-xs text-slate-500">
              Recurring campus problem areas computed from all submitted reports
            </p>
          </div>

          <div className="space-y-3">
            {insights.categoryBreakdown.map((cat) => {
              const pct = Math.round((cat.count / maxCategoryCount) * 100);
              return (
                <div key={cat.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">
                      {cat.category}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {cat.count} total · {cat.open} active
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-teal-700 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-700">
              Top Campus Location Hotspots
            </h3>
            <div className="divide-y divide-slate-100">
              {insights.locationHotspots.map((loc) => (
                <div
                  key={loc.location}
                  className="py-2 flex items-center justify-between text-xs gap-4"
                >
                  <span className="text-slate-700 truncate">{loc.location}</span>
                  <span className="font-mono tabular-nums text-slate-500 shrink-0">
                    {loc.count} reports · Avg {loc.avgPriority}/100
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Coordinator Progress Snapshot + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-teal-700" aria-hidden="true" />
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Coordinator Leadership Progress
                </h2>
                <p className="text-xs text-slate-500">
                  Projects managed and tasks completed across Student, Deputy, and Department Coordinators
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('coordinators')}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Open Full Tracker
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-4">Coordinator</th>
                  <th className="py-2.5 px-3 text-right">Projects</th>
                  <th className="py-2.5 px-3 text-right">Tasks Done</th>
                  <th className="py-2.5 pl-3 text-right">Completion</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {coordinatorsProgress.map((item) => (
                  <tr key={item.coordinator.id} className="hover:bg-slate-50/60">
                    <td className="py-3 pr-4">
                      <p className="font-medium text-slate-900">
                        {item.coordinator.name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {item.roleLabel} · {item.coordinator.department}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800">
                      {item.projectsManagedCount}
                    </td>
                    <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800">
                      {item.tasksCompleted}/{item.totalTasks}
                    </td>
                    <td className="py-3 pl-3 text-right font-mono tabular-nums font-semibold text-teal-700">
                      {item.completionRate}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Recent Activity History
            </h2>
            <p className="text-xs text-slate-500">
              Audit trail of student reports and coordinator actions
            </p>
          </div>

          <div className="divide-y divide-slate-100">
            {recentActivities.slice(0, 5).map((act) => (
              <div key={act.id} className="py-2.5 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-medium text-slate-700">
                    {act.actorName} · {act.actorRole}
                  </span>
                  <span className="font-mono tabular-nums">
                    {new Date(act.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {act.note}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
