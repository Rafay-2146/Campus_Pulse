import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  BarChart3,
  ClipboardCheck,
  FilePlus2,
  LogIn,
  LogOut,
  Menu,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  auth,
  authFetch,
  formatFirebaseAuthError,
  logOut,
  signInWithGoogle,
} from './lib/firebase';
import type { AppView, AuthUserProfile, BootstrapPayload } from './types';
import { OverviewView } from './components/OverviewView';
import { ReportIssueView } from './components/ReportIssueView';
import { TrackReportView } from './components/TrackReportView';
import { CoordinatorsRulebookView } from './components/CoordinatorsRulebookView';
import { AdminConsoleView } from './components/AdminConsoleView';

const NAV_ITEMS: Array<{
  id: AppView;
  label: string;
  icon: typeof BarChart3;
}> = [
  { id: 'overview', label: 'Overview & Insights', icon: BarChart3 },
  { id: 'report', label: 'Report Issue', icon: FilePlus2 },
  { id: 'track', label: 'Track Report', icon: Search },
  { id: 'coordinators', label: 'Coordinators & Tasks', icon: ClipboardCheck },
  { id: 'admin', label: 'Admin Issues', icon: ShieldAlert },
];

const STAFF_ROLES = new Set([
  'admin',
  'student_coordinator',
  'deputy_coordinator',
  'department_coordinator',
]);

export default function App() {
  const [view, setView] = useState<AppView>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [trackTargetId, setTrackTargetId] = useState<string | null>(null);

  const [data, setData] = useState<BootstrapPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUserProfile | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const fetchBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      const payload = await res.json();
      if (!res.ok) {
        setLoadError(payload.error || 'Failed to load CampusPulse data.');
        return;
      }
      setData(payload as BootstrapPayload);
      setLoadError(null);
    } catch {
      setLoadError('Unable to reach CampusPulse API. Please retry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchBootstrap();
  }, [fetchBootstrap]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setAuthUser(null);
        setAuthReady(true);
        return;
      }
      try {
        const res = await authFetch('/api/auth/me');
        if (res.ok) {
          const payload = await res.json();
          setAuthUser(payload.user as AuthUserProfile);
        } else {
          setAuthUser(null);
        }
      } catch {
        setAuthUser(null);
      } finally {
        setAuthReady(true);
      }
    });
    return () => unsubscribe();
  }, []);

  async function handleSignIn() {
    setAuthError(null);
    try {
      await signInWithGoogle();
      const res = await authFetch('/api/auth/me');
      if (res.ok) {
        const payload = await res.json();
        setAuthUser(payload.user as AuthUserProfile);
      }
    } catch (err) {
      setAuthError(formatFirebaseAuthError(err));
    }
  }

  async function handleSignOut() {
    await logOut();
    setAuthUser(null);
  }

  function navigateTo(nextView: AppView) {
    setView(nextView);
    setMobileMenuOpen(false);
  }

  function handleTrackReport(trackingId: string) {
    setTrackTargetId(trackingId);
    setView('track');
    setMobileMenuOpen(false);
  }

  const isStaff = Boolean(authUser && STAFF_ROLES.has(authUser.role));
  const currentTitle =
    NAV_ITEMS.find((n) => n.id === view)?.label ?? 'Overview & Insights';

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col bg-white border-r border-slate-200 shrink-0">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              navigateTo('overview');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            CampusPulse
          </a>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 p-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-2">
          {authReady && authUser ? (
            <div className="space-y-2">
              <div className="text-xs">
                <p className="font-semibold text-slate-900 truncate">
                  {authUser.displayName}
                </p>
                <p className="text-slate-500 truncate">{authUser.email}</p>
                <p className="font-mono text-teal-700 mt-0.5">
                  {authUser.role.replace(/_/g, ' ')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void handleSignIn()}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Staff Google Sign-In</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full flex flex-col border-r border-slate-200 z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="font-display text-lg font-bold text-slate-900">
                CampusPulse
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 p-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium cursor-pointer ${
                      active
                        ? 'bg-teal-50 text-teal-800'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              {authUser ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="w-full py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 cursor-pointer"
                >
                  Sign Out ({authUser.role})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="w-full py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-800 cursor-pointer"
                >
                  Staff Google Sign-In
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden lg:inline">
                CampusPulse
              </span>
              <span className="text-slate-300 hidden lg:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-slate-900 truncate">
                {currentTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {view !== 'report' && (
              <button
                type="button"
                onClick={() => navigateTo('report')}
                className="px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Report Issue
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {authError && (
            <div
              role="alert"
              className="mb-6 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start justify-between gap-3"
            >
              <span>{authError}</span>
              <button
                type="button"
                onClick={() => setAuthError(null)}
                aria-label="Dismiss sign-in notice"
                className="text-amber-800 hover:text-amber-950 font-medium whitespace-nowrap shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {loading ? (
            <div className="space-y-6" aria-busy="true">
              <div className="h-36 bg-white border border-slate-200 rounded-xl animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse"
                  />
                ))}
              </div>
            </div>
          ) : loadError || !data ? (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
              <p className="text-base font-semibold text-slate-900">
                Could not load CampusPulse data
              </p>
              <p className="text-sm text-slate-600">{loadError}</p>
              <button
                type="button"
                onClick={() => void fetchBootstrap()}
                className="px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 cursor-pointer"
              >
                Retry Connection
              </button>
            </div>
          ) : (
            <>
              {view === 'overview' && (
                <OverviewView
                  data={data}
                  onNavigate={navigateTo}
                  onTrackReport={handleTrackReport}
                />
              )}
              {view === 'report' && (
                <ReportIssueView
                  onSubmitted={fetchBootstrap}
                  onTrackReport={handleTrackReport}
                />
              )}
              {view === 'track' && (
                <TrackReportView
                  initialTrackingId={trackTargetId}
                  availableReports={data.reports}
                />
              )}
              {view === 'coordinators' && (
                <CoordinatorsRulebookView
                  coordinatorsProgress={data.coordinatorsProgress}
                  rulebookChecks={data.rulebookChecks}
                  authUser={authUser}
                  isStaff={isStaff}
                  onRefresh={fetchBootstrap}
                  onSignIn={() => void handleSignIn()}
                />
              )}
              {view === 'admin' && (
                <AdminConsoleView
                  reports={data.reports}
                  coordinatorsProgress={data.coordinatorsProgress}
                  authUser={authUser}
                  isStaff={isStaff}
                  onRefresh={fetchBootstrap}
                  onSignIn={() => void handleSignIn()}
                  onTrackReport={handleTrackReport}
                />
              )}
            </>
          )}
        </main>

        <footer className="border-t border-slate-200 bg-white px-4 sm:px-8 py-4 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>CampusPulse · University Campus Issue Management</span>
          <span>Explainable rule-based scoring · PostgreSQL persistence</span>
        </footer>
      </div>
    </div>
  );
}
