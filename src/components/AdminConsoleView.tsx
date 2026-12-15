import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Database,
  Lock,
  Save,
  Shield,
} from 'lucide-react';
import { authFetch } from '../lib/firebase';
import {
  ISSUE_CATEGORIES,
  REPORT_STATUSES,
  type CoordinatorProgressSummary,
} from '../lib/intelligence';
import type { ActivityLogItem, AuthUserProfile, ReportItem } from '../types';
import { PriorityText, StatusText } from './StatusText';

interface AdminConsoleViewProps {
  reports: ReportItem[];
  coordinatorsProgress: CoordinatorProgressSummary[];
  authUser: AuthUserProfile | null;
  isStaff: boolean;
  onRefresh: () => Promise<void>;
  onSignIn: () => void;
  onTrackReport: (trackingId: string) => void;
}

interface DirectoryUser {
  id: number;
  email: string;
  displayName: string;
  role: string;
  department: string | null;
}

function formatDurationHours(createdAt: string, resolvedAt: string | null): string {
  if (!resolvedAt) return 'Active';
  const start = new Date(createdAt).getTime();
  const end = new Date(resolvedAt).getTime();
  if (end < start) return '—';
  const hours = (end - start) / (1000 * 60 * 60);
  return `${hours.toFixed(1)} hrs`;
}

export function AdminConsoleView({
  reports,
  coordinatorsProgress,
  authUser,
  isStaff,
  onRefresh,
  onSignIn,
  onTrackReport,
}: AdminConsoleViewProps) {
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedReportId, setSelectedReportId] = useState<number | null>(
    reports[0]?.id ?? null,
  );

  const selectedReport =
    reports.find((r) => r.id === selectedReportId) ?? reports[0] ?? null;

  const [editStatus, setEditStatus] = useState<string>(
    selectedReport?.status ?? 'Open',
  );
  const [editDepartment, setEditDepartment] = useState<string>(
    selectedReport?.assignedDepartment ?? '',
  );
  const [editCoordinatorId, setEditCoordinatorId] = useState<string>(
    selectedReport?.assignedCoordinatorId
      ? String(selectedReport.assignedCoordinatorId)
      : '',
  );
  const [editNote, setEditNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const [selectedActivities, setSelectedActivities] = useState<ActivityLogItem[]>([]);
  const [activitiesLoading, setActivitiesLoading] = useState(false);
  const [directoryUsers, setDirectoryUsers] = useState<DirectoryUser[]>([]);

  useEffect(() => {
    if (selectedReport) {
      setEditStatus(selectedReport.status);
      setEditDepartment(selectedReport.assignedDepartment ?? '');
      setEditCoordinatorId(
        selectedReport.assignedCoordinatorId
          ? String(selectedReport.assignedCoordinatorId)
          : '',
      );
    }
  }, [selectedReport?.id, selectedReport?.updatedAt]);

  useEffect(() => {
    if (!selectedReport) {
      setSelectedActivities([]);
      return;
    }
    let active = true;
    setActivitiesLoading(true);
    fetch(`/api/reports/${selectedReport.id}/activities`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.activities) {
          setSelectedActivities(data.activities as ActivityLogItem[]);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setActivitiesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedReport?.id, selectedReport?.updatedAt]);

  useEffect(() => {
    if (!isStaff) return;
    let active = true;
    authFetch('/api/admin/users')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.users) {
          setDirectoryUsers(data.users);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isStaff]);

  const totalCount = reports.length;
  const openActiveCount = reports.filter((r) => r.status !== 'Resolved').length;
  const solvedReports = reports.filter((r) => r.status === 'Resolved');

  const filteredReports = reports.filter((r) => {
    const matchesStatus =
      statusFilter === 'All'
        ? true
        : statusFilter === 'Active'
          ? r.status !== 'Resolved'
          : r.status === statusFilter;
    const term = searchTerm.trim().toLowerCase();
    const matchesTerm =
      !term ||
      r.trackingId.toLowerCase().includes(term) ||
      r.title.toLowerCase().includes(term) ||
      r.location.toLowerCase().includes(term) ||
      r.category.toLowerCase().includes(term);
    return matchesStatus && matchesTerm;
  });

  async function saveReportChange(params: {
    reportId: number;
    trackingId: string;
    status: string;
    assignedDepartment: string | null;
    assignedCoordinatorId: number | null;
    note: string;
  }) {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await authFetch(`/api/reports/${params.reportId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: params.status,
          assignedDepartment: params.assignedDepartment,
          assignedCoordinatorId: params.assignedCoordinatorId,
          note: params.note,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setFeedback({
          type: 'error',
          message: payload.error || 'Unable to update report.',
        });
        return;
      }

      setEditNote('');
      setFeedback({
        type: 'success',
        message: `Updated ${params.trackingId} to "${params.status}" and recorded resolution audit entry.`,
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Failed to update report.',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedReport) return;
    await saveReportChange({
      reportId: selectedReport.id,
      trackingId: selectedReport.trackingId,
      status: editStatus,
      assignedDepartment: editDepartment || null,
      assignedCoordinatorId: editCoordinatorId
        ? Number(editCoordinatorId)
        : null,
      note: editNote,
    });
  }

  async function handleQuickVerifySolved(report: ReportItem) {
    setSelectedReportId(report.id);
    await saveReportChange({
      reportId: report.id,
      trackingId: report.trackingId,
      status: 'Resolved',
      assignedDepartment: report.assignedDepartment,
      assignedCoordinatorId: report.assignedCoordinatorId,
      note: `Marked solved by ${authUser?.displayName ?? 'Admin'} for post-resolution verification.`,
    });
  }

  async function handleConfirmPostResolutionCheck(report: ReportItem) {
    const customNote = editNote.trim();
    await saveReportChange({
      reportId: report.id,
      trackingId: report.trackingId,
      status: 'Resolved',
      assignedDepartment: editDepartment || report.assignedDepartment,
      assignedCoordinatorId: editCoordinatorId
        ? Number(editCoordinatorId)
        : report.assignedCoordinatorId,
      note:
        customNote.length >= 3
          ? customNote
          : `Post-resolution check passed and verified solved by ${authUser?.displayName ?? 'Admin'}.`,
    });
  }

  async function handleRoleChange(userId: number, role: string) {
    try {
      const res = await authFetch(`/api/admin/users/${userId}/role`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setFeedback({
          type: 'error',
          message: payload.error || 'Unable to change user role.',
        });
        return;
      }
      setDirectoryUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role } : u)),
      );
      setFeedback({
        type: 'success',
        message: `Updated role for ${payload.user.email} to ${role}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Role update failed.',
      });
    }
  }

  if (!isStaff) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Admin Issues & Resolution Review
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Review all campus issues, assign coordinators, and verify solved
            reports after resolution.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">All Issues</p>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {totalCount}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">
              Active / Unresolved
            </p>
            <p className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1">
              {openActiveCount}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">
              Solved (Resolved)
            </p>
            <p className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
              {solvedReports.length}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-2xl space-y-4">
          <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-700">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-semibold text-slate-900">
            Administrator or Coordinator Sign-In Required
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            To protect issue integrity, only signed-in Administrators and
            Coordinators can view the full management queue, update statuses,
            assign departments, or sign off solved issues.
          </p>
          {authUser ? (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              Signed in as <span className="font-semibold">{authUser.email}</span>{' '}
              with role <span className="font-mono">{authUser.role}</span>. An
              administrator must promote your account to Coordinator or Admin to
              unlock management controls.
            </div>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="px-5 py-2.5 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 transition-colors cursor-pointer"
            >
              Sign in with Google
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Admin Issues & Resolution Verification
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Signed in as {authUser?.displayName} ({authUser?.role.replace(/_/g, ' ')})
            · Inspect all campus issues, resolve active reports, and verify solved
            cases.
          </p>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">All Issues</p>
              <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                {totalCount}
              </p>
            </div>
            <Clock className="w-4 h-4 text-slate-400" aria-hidden="true" />
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Pending / Active
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-0.5">
                {openActiveCount}
              </p>
            </div>
            <AlertCircle className="w-4 h-4 text-amber-600" aria-hidden="true" />
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                Solved & Ready to Check
              </p>
              <p className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-0.5">
                {solvedReports.length}
              </p>
            </div>
            <CheckCircle2
              className="w-4 h-4 text-emerald-700"
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Filter Segmented Control */}
        <div className="inline-flex flex-nowrap overflow-x-auto max-w-full items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {['All', 'Active', ...REPORT_STATUSES].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st === 'Resolved'
                ? `Solved (${solvedReports.length})`
                : st === 'Active'
                  ? `Active (${openActiveCount})`
                  : st}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* All Issues Table */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="admin-search" className="sr-only">
              Filter reports
            </label>
            <input
              id="admin-search"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter by tracking ID, title, location, or category..."
              className="w-full px-3.5 py-2 rounded-lg border border-slate-300 text-xs text-slate-900"
            />
          </div>

          {filteredReports.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg">
              <p className="text-sm font-medium text-slate-700">
                No issues match this filter
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Try switching the status filter or clearing your search query.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <th className="py-2.5 pr-3">Issue</th>
                    <th className="py-2.5 px-3">Priority</th>
                    <th className="py-2.5 px-3">Status / Time</th>
                    <th className="py-2.5 pl-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredReports.map((r) => {
                    const isSelected = selectedReport?.id === r.id;
                    return (
                      <tr
                        key={r.id}
                        className={
                          isSelected ? 'bg-teal-50/50' : 'hover:bg-slate-50'
                        }
                      >
                        <td className="py-3 pr-3">
                          <p className="font-mono font-semibold text-slate-900">
                            {r.trackingId}
                          </p>
                          <p className="font-medium text-slate-800 line-clamp-1">
                            {r.title}
                          </p>
                          <p className="text-slate-500">
                            {r.location} ·{' '}
                            {r.assignedCoordinatorName ?? 'Unassigned'}
                          </p>
                        </td>
                        <td className="py-3 px-3">
                          <PriorityText score={r.priorityScore} />
                        </td>
                        <td className="py-3 px-3 space-y-0.5">
                          <StatusText status={r.status} />
                          <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {formatDurationHours(r.createdAt, r.resolvedAt)}
                          </p>
                        </td>
                        <td className="py-3 pl-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {r.status !== 'Resolved' && (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleQuickVerifySolved(r)}
                                className="px-2.5 py-1 rounded-md bg-emerald-700 text-white font-medium hover:bg-emerald-800 cursor-pointer whitespace-nowrap"
                              >
                                Solve
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSelectedReportId(r.id)}
                              className="px-2.5 py-1 rounded-md border border-slate-300 bg-white text-slate-800 font-medium hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                            >
                              {isSelected ? 'Checking' : 'Inspect'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Inspector + Resolution Verification + Activity History */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          {selectedReport ? (
            <>
              <form onSubmit={handleSaveUpdate} className="space-y-4">
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <p className="font-mono text-xs font-semibold text-teal-700">
                      {selectedReport.trackingId} · {selectedReport.category}
                    </p>
                    <h2 className="text-base font-semibold text-slate-900 mt-0.5">
                      {selectedReport.title}
                    </h2>
                    <p className="text-xs text-slate-600 mt-1">
                      {selectedReport.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onTrackReport(selectedReport.trackingId)}
                    className="text-xs text-teal-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Public View
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 rounded-lg p-3">
                  <div>
                    <p className="text-slate-500">Submitted</p>
                    <p className="font-mono text-slate-900 mt-0.5">
                      {new Date(selectedReport.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Resolution Status</p>
                    <p className="font-mono text-slate-900 mt-0.5">
                      {selectedReport.resolvedAt
                        ? `Solved (${formatDurationHours(
                            selectedReport.createdAt,
                            selectedReport.resolvedAt,
                          )})`
                        : 'Pending Resolution'}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-status"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Report Status
                  </label>
                  <select
                    id="edit-status"
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900"
                  >
                    {REPORT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="edit-dept"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Department
                    </label>
                    <select
                      id="edit-dept"
                      value={editDepartment}
                      onChange={(e) => setEditDepartment(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900"
                    >
                      <option value="">Pending Assignment</option>
                      {ISSUE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="edit-coord"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Coordinator
                    </label>
                    <select
                      id="edit-coord"
                      value={editCoordinatorId}
                      onChange={(e) => setEditCoordinatorId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900"
                    >
                      <option value="">Unassigned</option>
                      {coordinatorsProgress.map((c) => (
                        <option key={c.coordinator.id} value={c.coordinator.id}>
                          {c.coordinator.name} ({c.roleLabel})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="edit-note"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Resolution / Verification Note
                  </label>
                  <textarea
                    id="edit-note"
                    rows={3}
                    required
                    value={editNote}
                    onChange={(e) => setEditNote(e.target.value)}
                    placeholder="Record repair verification, sign-off details, or reopen reason..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900"
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 disabled:opacity-60 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{saving ? 'Saving Update...' : 'Save & Log Activity'}</span>
                  </button>
                  {selectedReport.status === 'Resolved' && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleConfirmPostResolutionCheck(selectedReport)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-emerald-300 bg-emerald-50 text-emerald-900 text-xs font-medium hover:bg-emerald-100 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Confirm Solved Check</span>
                    </button>
                  )}
                </div>
              </form>

              {/* Post-Resolution Audit Trail */}
              <div className="pt-4 border-t border-slate-100 space-y-2.5">
                <h3 className="text-xs font-semibold text-slate-800">
                  Resolution Audit Trail ({selectedActivities.length})
                </h3>
                {activitiesLoading ? (
                  <p className="text-xs text-slate-500">Loading history...</p>
                ) : selectedActivities.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No activity history logged yet.
                  </p>
                ) : (
                  <ol className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                    {selectedActivities.map((act) => (
                      <li key={act.id} className="py-2 space-y-0.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            {act.previousStatus
                              ? `${act.previousStatus} → ${act.newStatus}`
                              : act.newStatus}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {new Date(act.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-slate-700">{act.note}</p>
                        <p className="text-slate-500">
                          {act.actorName} ({act.actorRole})
                        </p>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </>
          ) : (
            <p className="text-xs text-slate-500">
              Select an issue from the table to inspect or verify its resolution.
            </p>
          )}
        </section>
      </div>

      {/* Role Management & Architecture Reference */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-teal-700" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                User Role Directory
              </h2>
              <p className="text-xs text-slate-500">
                Primary admins can grant Student, Deputy, or Department
                Coordinator privileges to signed-in users
              </p>
            </div>
          </div>

          {directoryUsers.length === 0 ? (
            <p className="text-xs text-slate-500">
              No authenticated accounts recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {directoryUsers.map((u) => (
                <div
                  key={u.id}
                  className="py-2.5 flex items-center justify-between gap-4 text-xs"
                >
                  <div>
                    <p className="font-medium text-slate-900">{u.displayName}</p>
                    <p className="text-slate-500">{u.email}</p>
                  </div>
                  {authUser?.role === 'admin' ? (
                    <select
                      aria-label={`Role for ${u.email}`}
                      value={u.role}
                      onChange={(e) => void handleRoleChange(u.id, e.target.value)}
                      className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-800 text-xs"
                    >
                      <option value="student">student</option>
                      <option value="student_coordinator">
                        student_coordinator
                      </option>
                      <option value="deputy_coordinator">
                        deputy_coordinator
                      </option>
                      <option value="department_coordinator">
                        department_coordinator
                      </option>
                      <option value="admin">admin</option>
                    </select>
                  ) : (
                    <span className="font-mono text-slate-700">{u.role}</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-teal-700" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              PostgreSQL Persistence & Access Control
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            CampusPulse persists all reports, activity audit trails, coordinator
            projects, and user roles in PostgreSQL with Firebase Google Sign-In
            verification on protected staff endpoints.
          </p>
          <ul className="text-xs text-slate-700 space-y-1.5 font-mono">
            <li>· reports & activity_logs (Tracking & audit history)</li>
            <li>· coordinators & coordinator_projects (Workload & tasks)</li>
            <li>· users (Role-based access control)</li>
            <li>· database/schema.sql (Portable PostgreSQL DDL)</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
