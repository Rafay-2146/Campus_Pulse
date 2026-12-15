import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  FileWarning,
  Info,
  Send,
} from 'lucide-react';
import {
  ISSUE_CATEGORIES,
  SEVERITY_LEVELS,
  type SeverityLevel,
} from '../lib/intelligence';
import type { DraftAnalysisResponse } from '../types';

interface ReportIssueViewProps {
  onSubmitted: () => Promise<void>;
  onTrackReport: (trackingId: string) => void;
}

const PRESET_LOCATIONS = [
  'Science Block - Lab 204',
  'Central Library - 2nd Floor',
  'Student Center - Main Canteen',
  'Engineering Wing - Room 108',
  'Hostel B - Ground Floor',
  'Main Auditorium',
];

export function ReportIssueView({
  onSubmitted,
  onTrackReport,
}: ReportIssueViewProps) {
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<SeverityLevel>('Medium');
  const [affectedCount, setAffectedCount] = useState<number>(10);
  const [categoryOverride, setCategoryOverride] = useState<string>('');
  const [reporterName, setReporterName] = useState('');

  const [analysis, setAnalysis] = useState<DraftAnalysisResponse | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<{
    trackingId: string;
    category: string;
    priorityScore: number;
    duplicateOfTrackingId: string | null;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Debounced live intelligence preview from server rules + DB duplicate scan
  useEffect(() => {
    const trimmedTitle = title.trim();
    const trimmedDesc = description.trim();
    if (trimmedTitle.length < 3 && trimmedDesc.length < 5) {
      setAnalysis(null);
      return;
    }

    const timer = setTimeout(async () => {
      setAnalyzing(true);
      try {
        const res = await fetch('/api/reports/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: trimmedTitle,
            description: trimmedDesc,
            location: location.trim(),
            severity,
            affectedCount,
          }),
        });
        if (res.ok) {
          const payload = (await res.json()) as DraftAnalysisResponse;
          setAnalysis(payload);
        }
      } catch {
        // Ignore transient typing preview errors
      } finally {
        setAnalyzing(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [title, description, location, severity, affectedCount]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          location,
          description,
          severity,
          affectedCount,
          category: categoryOverride || undefined,
          reporterName: reporterName || undefined,
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        setErrorMsg(payload.error || 'Could not submit report.');
        return;
      }

      setSubmittedResult({
        trackingId: payload.report.trackingId,
        category: payload.report.category,
        priorityScore: payload.report.priorityScore,
        duplicateOfTrackingId: payload.report.duplicateOfTrackingId,
      });

      setTitle('');
      setLocation('');
      setDescription('');
      setCategoryOverride('');
      setReporterName('');
      await onSubmitted();
    } catch {
      setErrorMsg('Network error while submitting your report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyId(id: string) {
    navigator.clipboard?.writeText(id);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function fillSampleDuplicate() {
    setTitle('Electrical outlet sparking in Science Block Lab 204');
    setLocation('Science Block - Lab 204');
    setDescription(
      'Observed sparks and smoke coming from the workbench power outlet affecting the entire lab section.',
    );
    setSeverity('Critical');
    setAffectedCount(40);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Submit Campus Issue Report
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Reports are stored in PostgreSQL and analyzed using deterministic,
            explainable classification, priority scoring, and duplicate detection.
          </p>
        </div>

        <button
          type="button"
          onClick={fillSampleDuplicate}
          className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer self-start"
        >
          Fill Demo Hazard Report
        </button>
      </div>

      {submittedResult && (
        <div
          role="status"
          className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
        >
          <div className="space-y-1">
            <p className="text-sm font-semibold text-emerald-900">
              Report submitted and saved to PostgreSQL
            </p>
            <p className="text-xs text-emerald-800">
              Tracking ID:{' '}
              <span className="font-mono font-bold">
                {submittedResult.trackingId}
              </span>{' '}
              · Category: {submittedResult.category} · Priority:{' '}
              <span className="font-mono font-semibold">
                {submittedResult.priorityScore}/100
              </span>
              {submittedResult.duplicateOfTrackingId
                ? ` · Linked possible duplicate: ${submittedResult.duplicateOfTrackingId}`
                : ''}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleCopyId(submittedResult.trackingId)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-300 bg-white text-xs font-medium text-emerald-800 hover:bg-emerald-50 whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{copied ? 'Copied' : 'Copy ID'}</span>
            </button>
            <button
              type="button"
              onClick={() => onTrackReport(submittedResult.trackingId)}
              className="px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 whitespace-nowrap cursor-pointer"
            >
              Track This Report
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Intake Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          {errorMsg && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="issue-title"
              className="block text-sm font-medium text-slate-800"
            >
              Issue Title
            </label>
            <input
              id="issue-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Exposed electrical sparks near Lab 204 workbench"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="issue-location"
              className="block text-sm font-medium text-slate-800"
            >
              Campus Location
            </label>
            <input
              id="issue-location"
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Science Block - Lab 204"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {PRESET_LOCATIONS.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => setLocation(loc)}
                  className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-xs text-slate-700 transition-colors cursor-pointer"
                >
                  {loc}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="issue-description"
              className="block text-sm font-medium text-slate-800"
            >
              Detailed Description
            </label>
            <textarea
              id="issue-description"
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what happened, safety risks, and how it affects students..."
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-slate-800">
                Severity Level
              </span>
              <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
                {SEVERITY_LEVELS.map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setSeverity(lvl)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      severity === lvl
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="affected-count"
                className="block text-sm font-medium text-slate-800"
              >
                Estimated People Affected
              </label>
              <input
                id="affected-count"
                type="number"
                min={1}
                max={5000}
                required
                value={affectedCount}
                onChange={(e) =>
                  setAffectedCount(Math.max(1, Number(e.target.value) || 1))
                }
                className="w-full px-3.5 py-2 rounded-lg border border-slate-300 font-mono text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="category-override"
                className="block text-sm font-medium text-slate-800"
              >
                Category (Optional Override)
              </label>
              <select
                id="category-override"
                value={categoryOverride}
                onChange={(e) => setCategoryOverride(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              >
                <option value="">
                  Auto ({analysis?.classification.category ?? 'Rule Engine'})
                </option>
                {ISSUE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reporter-name"
                className="block text-sm font-medium text-slate-800"
              >
                Your Name / Student ID (Optional)
              </label>
              <input
                id="reporter-name"
                type="text"
                value={reporterName}
                onChange={(e) => setReporterName(e.target.value)}
                placeholder="Anonymous Student"
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>{submitting ? 'Submitting...' : 'Submit Report'}</span>
            </button>
          </div>
        </form>

        {/* Live Explainable Intelligence Panel */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Explainable Triage Preview
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Deterministic keyword rules & Jaccard text similarity (no ML/AI)
              </p>
            </div>
            {analyzing && (
              <span className="text-xs font-mono text-slate-400">
                Scanning...
              </span>
            )}
          </div>

          {!analysis ? (
            <div className="py-8 px-4 border border-dashed border-slate-200 rounded-lg text-center space-y-1.5">
              <Info className="w-5 h-5 text-slate-400 mx-auto" aria-hidden="true" />
              <p className="text-sm font-medium text-slate-700">
                Start typing an issue title and description
              </p>
              <p className="text-xs text-slate-500">
                Live category suggestion, priority score breakdown, and duplicate
                report checks will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* 1. Classification */}
              <div className="pb-4 border-b border-slate-100 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>1. Suggested Category</span>
                  <span className="font-mono tabular-nums">
                    {analysis.classification.confidence}% rule match
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-900">
                  {analysis.classification.category}
                </p>
                <p className="text-xs text-slate-600">
                  {analysis.classification.reasoning}
                </p>
              </div>

              {/* 2. Priority Score */}
              <div className="pb-4 border-b border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-slate-500">
                    2. Explainable Priority Score
                  </span>
                  <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
                    {analysis.priority.total}/100 · {analysis.priority.band}
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      analysis.priority.total >= 80
                        ? 'bg-rose-600'
                        : analysis.priority.total >= 65
                          ? 'bg-amber-600'
                          : 'bg-teal-700'
                    }`}
                    style={{ width: `${analysis.priority.total}%` }}
                  />
                </div>
                <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                  <div className="bg-slate-50 rounded-lg p-2">
                    <p className="text-slate-500">Severity</p>
                    <p className="font-mono font-semibold text-slate-900">
                      +{analysis.priority.severityPoints} pts
                    </p>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-2">
                    <p className="text-slate-500">People Scale</p>
                    <p className="font-mono font-semibold text-slate-900">
                      +{analysis.priority.affectedPoints} pts
                    </p>
                  </div>
                  <div className="bg-slate-50 rounded-lg p-2">
                    <p className="text-slate-500">Safety Keywords</p>
                    <p className="font-mono font-semibold text-slate-900">
                      +{analysis.priority.safetyPoints} pts
                    </p>
                  </div>
                </div>
                {analysis.priority.matchedHazards.length > 0 && (
                  <p className="text-xs text-slate-600">
                    Hazard terms detected:{' '}
                    <span className="font-mono text-slate-800">
                      {analysis.priority.matchedHazards.join(', ')}
                    </span>
                  </p>
                )}
              </div>

              {/* 3. Duplicate Detection */}
              <div className="space-y-2">
                <span className="block text-xs text-slate-500">
                  3. Duplicate Detection Scan
                </span>

                {analysis.duplicates.length === 0 ? (
                  <p className="text-xs text-emerald-700 font-medium">
                    No matching open reports found in PostgreSQL.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {analysis.duplicates.map((dup) => (
                      <div
                        key={dup.trackingId}
                        className="p-3 rounded-lg bg-amber-50 border border-amber-200 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                            <FileWarning className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              Possible match · {dup.similarityScore}% similar
                            </span>
                          </span>
                          <span className="font-mono text-xs font-semibold text-amber-900">
                            {dup.trackingId}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-slate-900">
                          {dup.title}
                        </p>
                        <p className="text-xs text-slate-600">
                          {dup.reason} · Status: {dup.status}
                        </p>
                        <button
                          type="button"
                          onClick={() => onTrackReport(dup.trackingId)}
                          className="text-xs font-medium text-teal-800 hover:underline cursor-pointer"
                        >
                          Open {dup.trackingId} timeline
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
