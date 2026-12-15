import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Circle,
  FolderKanban,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import type { CoordinatorProgressSummary } from '../lib/intelligence';
import { authFetch } from '../lib/firebase';
import type { AuthUserProfile, RulebookCheckItem } from '../types';
import { StatusText } from './StatusText';

interface CoordinatorsRulebookViewProps {
  coordinatorsProgress: CoordinatorProgressSummary[];
  rulebookChecks: RulebookCheckItem[];
  authUser: AuthUserProfile | null;
  isStaff: boolean;
  onRefresh: () => Promise<void>;
  onSignIn: () => void;
}

const ROLE_FILTERS = [
  { id: 'all', label: 'All Coordinators' },
  { id: 'student_coordinator', label: 'Student Coordinator' },
  { id: 'deputy_coordinator', label: 'Deputy Coordinator' },
  { id: 'department_coordinator', label: 'Department Coordinator' },
] as const;

const ROLE_RESPONSIBILITIES = [
  {
    role: 'Student Coordinator',
    scope: 'Intake & Campus Outreach',
    summary:
      'Oversees student issue reporting channels, verifies tracking ID accessibility, and coordinates campus-wide awareness.',
  },
  {
    role: 'Deputy Coordinator',
    scope: 'Operations & SLA Oversight',
    summary:
      'Monitors unresolved high-priority incidents, coordinates cross-department escalations, and verifies operational standards.',
  },
  {
    role: 'Department Coordinator',
    scope: 'Technical & Field Resolution',
    summary:
      'Executes technical fixes across Electrical & Safety, IT & Wi-Fi, Plumbing, and Academic Equipment units.',
  },
];

export function CoordinatorsRulebookView({
  coordinatorsProgress,
  rulebookChecks,
  isStaff,
  onRefresh,
  onSignIn,
}: CoordinatorsRulebookViewProps) {
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [coordinatorId, setCoordinatorId] = useState<number>(
    coordinatorsProgress[0]?.coordinator.id ?? 1,
  );
  const [projectName, setProjectName] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [category, setCategory] = useState('Campus Operations');
  const [dueDate, setDueDate] = useState('2026-12-15');
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const filteredCoords =
    roleFilter === 'all'
      ? coordinatorsProgress
      : coordinatorsProgress.filter(
          (item) => item.coordinator.roleType === roleFilter,
        );

  const totalProjectsAll = coordinatorsProgress.reduce(
    (sum, c) => sum + c.projectsManagedCount,
    0,
  );
  const totalTasksCompletedAll = coordinatorsProgress.reduce(
    (sum, c) => sum + c.tasksCompleted,
    0,
  );
  const totalTasksAll = coordinatorsProgress.reduce(
    (sum, c) => sum + c.totalTasks,
    0,
  );
  const completedChecks = rulebookChecks.filter((r) => r.isCompleted).length;

  async function handleAddTask(e: React.FormEvent) {
    e.preventDefault();
    setActionError(null);
    setSaving(true);
    try {
      const res = await authFetch('/api/coordinator-tasks', {
        method: 'POST',
        body: JSON.stringify({
          coordinatorId,
          projectName,
          taskTitle,
          category,
          dueDate,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setActionError(payload.error || 'Could not add task.');
        return;
      }
      setProjectName('');
      setTaskTitle('');
      await onRefresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to save task.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleTask(taskId: number, currentStatus: string) {
    setActionError(null);
    const nextStatus =
      currentStatus === 'Completed' ? 'In Progress' : 'Completed';
    try {
      const res = await authFetch(`/api/coordinator-tasks/${taskId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setActionError(payload.error || 'Could not update task.');
        return;
      }
      await onRefresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to update task.',
      );
    }
  }

  async function handleToggleRulebook(check: RulebookCheckItem) {
    setActionError(null);
    try {
      const res = await authFetch(`/api/rulebook/${check.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          isCompleted: !check.isCompleted,
          evidenceNote: check.evidenceNote,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setActionError(payload.error || 'Could not update rulebook check.');
        return;
      }
      await onRefresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Unable to update rulebook check.',
      );
    }
  }

  return (
    <div className="space-y-8">
      {/* Header & Role Segmented Filter */}
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Coordinator Progress & Operations
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-3xl">
            Tracks projects managed, tasks completed, and campus issues resolved
            across Student Coordinator, Deputy Coordinator, and Department
            Coordinator roles.
          </p>
        </div>

        <div className="inline-flex flex-nowrap overflow-x-auto max-w-full items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {ROLE_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setRoleFilter(f.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                roleFilter === f.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">
            Total Projects Managed
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {totalProjectsAll}
          </p>
          <p className="text-xs text-slate-500">
            Active initiatives across all coordinator tiers
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">
            Coordinator Tasks Completed
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900">
            {totalTasksCompletedAll}/{totalTasksAll}
          </p>
          <p className="text-xs text-slate-500">
            Verified deliverables in PostgreSQL
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
          <p className="text-xs font-medium text-slate-500">
            Operational Standards Met
          </p>
          <p className="text-2xl font-bold font-mono tabular-nums text-teal-700">
            {completedChecks}/{rulebookChecks.length}
          </p>
          <p className="text-xs text-slate-500">
            Verified campus SLA & governance checks
          </p>
        </div>
      </section>

      {actionError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Coordinator Progress Cards */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {filteredCoords.map((summary) => (
          <article
            key={summary.coordinator.id}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="space-y-1">
                <p className="text-xs font-medium text-teal-700">
                  {summary.roleLabel} · {summary.coordinator.department}
                </p>
                <h2 className="text-lg font-bold text-slate-900">
                  {summary.coordinator.name}
                </h2>
                <p className="text-xs text-slate-500">
                  {summary.coordinator.title}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-mono text-xl font-bold tabular-nums text-slate-900">
                  {summary.completionRate}%
                </p>
                <p className="text-xs text-slate-500">Overall Completion</p>
              </div>
            </div>

            {/* 3 Metrics Row */}
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="bg-slate-50 rounded-lg p-3">
                <p className="text-slate-500">Projects Managed</p>
                <p className="font-mono text-base font-bold text-slate-900 tabular-nums mt-0.5">
                  {summary.projectsManagedCount}
                </p>
              </div>
              <div className="bg-slate-50 rounded-lg p-3">
                <p className="text-slate-500">Tasks Completed</p>
                <p className="font-mono text-base font-bold text-slate-900 tabular-nums mt-0.5">
                  {summary.tasksCompleted}/{summary.totalTasks}
                </p>
              </div>
              <div className="bg-slate-50 rounded-lg p-3">
                <p className="text-slate-500">Issues Resolved</p>
                <p className="font-mono text-base font-bold text-slate-900 tabular-nums mt-0.5">
                  {summary.resolvedIssuesCount}/{summary.assignedIssuesCount}
                </p>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-teal-700 rounded-full transition-all"
                style={{ width: `${summary.completionRate}%` }}
              />
            </div>

            {/* Managed Projects List */}
            {summary.distinctProjectNames.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-500">
                  Projects Managed:
                </p>
                <p className="text-xs text-slate-800">
                  {summary.distinctProjectNames.join(' · ')}
                </p>
              </div>
            )}

            {/* Tasks Checklist */}
            <div className="space-y-2 pt-1">
              <p className="text-xs font-semibold text-slate-700">
                Assigned Tasks
              </p>
              {summary.tasks.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No tasks assigned to this coordinator yet.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {summary.tasks.map((task) => {
                    const done = task.status === 'Completed';
                    return (
                      <li
                        key={task.id}
                        className="py-2.5 flex items-start justify-between gap-3"
                      >
                        <div className="flex items-start gap-2.5 min-w-0">
                          {isStaff ? (
                            <button
                              type="button"
                              onClick={() =>
                                void handleToggleTask(task.id, task.status)
                              }
                              aria-label={`Toggle completion for ${task.taskTitle}`}
                              className="mt-0.5 text-teal-700 hover:text-teal-900 cursor-pointer shrink-0"
                            >
                              {done ? (
                                <CheckCircle2
                                  className="w-4 h-4 text-emerald-700"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Circle
                                  className="w-4 h-4 text-slate-400"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          ) : done ? (
                            <CheckCircle2
                              className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <Circle
                              className="w-4 h-4 text-slate-400 mt-0.5 shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <div className="min-w-0">
                            <p
                              className={`text-xs font-medium ${
                                done
                                  ? 'text-slate-500 line-through'
                                  : 'text-slate-900'
                              }`}
                            >
                              {task.taskTitle}
                            </p>
                            <p className="text-xs text-slate-500">
                              {task.projectName} · {task.category}
                              {task.dueDate ? ` · Due ${task.dueDate}` : ''}
                            </p>
                          </div>
                        </div>
                        <StatusText status={task.status} />
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </article>
        ))}
      </section>

      {/* Assign New Coordinator Task (Staff Only) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <FolderKanban
              className="w-4 h-4 text-teal-700"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Assign Coordinator Project Task
              </h2>
              <p className="text-xs text-slate-500">
                Log new projects and milestones for Student, Deputy, or
                Department Coordinators
              </p>
            </div>
          </div>

          {!isStaff && (
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer self-start"
            >
              Sign in as Coordinator / Admin to Edit
            </button>
          )}
        </div>

        {isStaff ? (
          <form
            onSubmit={handleAddTask}
            className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-3 space-y-1">
              <label
                htmlFor="task-coord"
                className="block text-xs font-medium text-slate-700"
              >
                Coordinator
              </label>
              <select
                id="task-coord"
                value={coordinatorId}
                onChange={(e) => setCoordinatorId(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900"
              >
                {coordinatorsProgress.map((c) => (
                  <option key={c.coordinator.id} value={c.coordinator.id}>
                    {c.coordinator.name} ({c.roleLabel})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3 space-y-1">
              <label
                htmlFor="task-project"
                className="block text-xs font-medium text-slate-700"
              >
                Project Name
              </label>
              <input
                id="task-project"
                type="text"
                required
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                placeholder="e.g., Library Wi-Fi Audit"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900"
              />
            </div>

            <div className="md:col-span-3 space-y-1">
              <label
                htmlFor="task-title"
                className="block text-xs font-medium text-slate-700"
              >
                Task Deliverable
              </label>
              <input
                id="task-title"
                type="text"
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="e.g., Verify access point failover"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-900"
              />
            </div>

            <div className="md:col-span-2 space-y-1">
              <label
                htmlFor="task-category"
                className="block text-xs font-medium text-slate-700"
              >
                Category
              </label>
              <select
                id="task-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white text-slate-900"
              >
                <option value="Campus Operations">Campus Operations</option>
                <option value="Issue Resolution">Issue Resolution</option>
                <option value="Infrastructure">Infrastructure</option>
                <option value="Governance & SLA">Governance & SLA</option>
              </select>
            </div>

            <div className="md:col-span-1">
              <button
                type="submit"
                disabled={saving}
                className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add</span>
              </button>
            </div>
          </form>
        ) : (
          <p className="text-xs text-slate-500">
            Read-only view for students. Sign in with an authorized Coordinator
            or Administrator Google account to add or complete tasks.
          </p>
        )}
      </section>

      {/* Campus Governance & Coordinator Responsibilities */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-teal-700" aria-hidden="true" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Campus Operations & Governance Checklist
              </h2>
              <p className="text-xs text-slate-500">
                Operational verification milestones assigned across Student,
                Deputy, and Department Coordinators
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {rulebookChecks.map((check) => (
              <div
                key={check.id}
                className="py-3.5 flex items-start justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  {isStaff ? (
                    <button
                      type="button"
                      onClick={() => void handleToggleRulebook(check)}
                      aria-label={`Toggle ${check.section}`}
                      className="mt-0.5 cursor-pointer shrink-0"
                    >
                      {check.isCompleted ? (
                        <CheckCircle2
                          className="w-4 h-4 text-emerald-700"
                          aria-hidden="true"
                        />
                      ) : (
                        <Circle
                          className="w-4 h-4 text-slate-400"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  ) : check.isCompleted ? (
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <Circle
                      className="w-4 h-4 text-slate-400 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-900">
                        {check.section}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-slate-500">
                        Owner: {check.ownerRole.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">{check.requirement}</p>
                    <p className="text-xs text-slate-500">
                      Evidence: {check.evidenceNote}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-xs font-medium whitespace-nowrap shrink-0 ${
                    check.isCompleted ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {check.isCompleted ? 'Verified' : 'Pending'}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Coordinator Tier Responsibilities
            </h2>
            <p className="text-xs text-slate-500">
              How projects and tasks are divided across campus leadership
            </p>
          </div>

          <div className="divide-y divide-slate-100">
            {ROLE_RESPONSIBILITIES.map((item) => (
              <div key={item.role} className="py-3 space-y-1">
                <div className="flex items-center justify-between text-sm gap-2">
                  <span className="font-medium text-slate-900">
                    {item.role}
                  </span>
                  <span className="text-xs font-medium text-teal-700">
                    {item.scope}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {item.summary}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
