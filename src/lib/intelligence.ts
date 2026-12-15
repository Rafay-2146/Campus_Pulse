export const ISSUE_CATEGORIES = [
  'Electrical & Safety',
  'IT & Wi-Fi',
  'Facilities & Maintenance',
  'Plumbing & Water',
  'Cleanliness & Sanitation',
  'Security & Access',
  'Academic Equipment',
] as const;

export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];

export const SEVERITY_LEVELS = ['Low', 'Medium', 'High', 'Critical'] as const;
export type SeverityLevel = (typeof SEVERITY_LEVELS)[number];

export const REPORT_STATUSES = [
  'Open',
  'In Progress',
  'Under Review',
  'Resolved',
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const COORDINATOR_ROLE_TYPES = [
  'student_coordinator',
  'deputy_coordinator',
  'department_coordinator',
] as const;
export type CoordinatorRoleType = (typeof COORDINATOR_ROLE_TYPES)[number];

export const COORDINATOR_ROLE_LABELS: Record<CoordinatorRoleType, string> = {
  student_coordinator: 'Student Coordinator',
  deputy_coordinator: 'Deputy Coordinator',
  department_coordinator: 'Department Coordinator',
};

const CATEGORY_KEYWORDS: Record<IssueCategory, string[]> = {
  'Electrical & Safety': [
    'wire',
    'wiring',
    'spark',
    'sparks',
    'electrical',
    'electric',
    'outlet',
    'socket',
    'breaker',
    'short circuit',
    'voltage',
    'light',
    'lights',
    'flicker',
    'blackout',
    'power',
    'smoke',
    'fire',
    'alarm',
    'hazard',
    'shock',
    'burn',
  ],
  'IT & Wi-Fi': [
    'wifi',
    'wi-fi',
    'internet',
    'network',
    'router',
    'ethernet',
    'portal',
    'server',
    'login',
    'slow connection',
    'disconnect',
    'lan',
    'bandwidth',
    'eduroam',
  ],
  'Facilities & Maintenance': [
    'chair',
    'desk',
    'table',
    'door',
    'window',
    'roof',
    'ceiling',
    'wall',
    'ac',
    'air conditioner',
    'hvac',
    'heating',
    'ventilation',
    'elevator',
    'lift',
    'stairs',
    'hinge',
    'broken glass',
    'fan',
  ],
  'Plumbing & Water': [
    'water',
    'leak',
    'leaking',
    'pipe',
    'tap',
    'faucet',
    'sink',
    'toilet',
    'drain',
    'clog',
    'flood',
    'flooding',
    'cooler',
    'drinking water',
    'sewage',
    'overflow',
  ],
  'Cleanliness & Sanitation': [
    'trash',
    'garbage',
    'bin',
    'dirty',
    'clean',
    'cleaning',
    'sanitation',
    'hygiene',
    'odor',
    'smell',
    'spill',
    'washroom',
    'restroom',
    'dust',
    'pest',
  ],
  'Security & Access': [
    'lock',
    'locked',
    'keycard',
    'badge',
    'id card',
    'gate',
    'camera',
    'cctv',
    'guard',
    'security',
    'unauthorized',
    'lighting outside',
    'parking',
    'entry',
    'emergency exit',
  ],
  'Academic Equipment': [
    'projector',
    'projector bulb',
    'lecture hall',
    'classroom',
    'screen',
    'whiteboard',
    'lab',
    'microscope',
    'oscilloscope',
    'computer',
    'pc',
    'workstation',
    'printer',
    'microphone',
    'speaker',
    'audio',
    'hdmi',
    'smartboard',
  ],
};

const HAZARD_KEYWORDS = [
  'spark',
  'sparks',
  'fire',
  'smoke',
  'shock',
  'exposed',
  'short circuit',
  'gas',
  'chemical',
  'flood',
  'flooding',
  'collapse',
  'broken glass',
  'emergency',
  'unsafe',
  'injury',
  'elevator',
  'trapped',
  'outage',
  'leak',
];

const STOP_WORDS = new Set([
  'a',
  'an',
  'the',
  'and',
  'or',
  'but',
  'in',
  'on',
  'at',
  'to',
  'for',
  'of',
  'with',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'this',
  'that',
  'it',
  'from',
  'by',
  'near',
  'since',
  'very',
  'has',
  'have',
  'not',
]);

export interface ClassificationResult {
  category: IssueCategory;
  confidence: number;
  matchedKeywords: string[];
  reasoning: string;
}

export function classifyIssue(
  title: string,
  description: string,
): ClassificationResult {
  const combined = `${title} ${description}`.toLowerCase();
  let bestCategory: IssueCategory = 'Facilities & Maintenance';
  let bestScore = 0;
  let bestMatches: string[] = [];

  for (const category of ISSUE_CATEGORIES) {
    const keywords = CATEGORY_KEYWORDS[category];
    const matched: string[] = [];
    let score = 0;

    for (const kw of keywords) {
      if (combined.includes(kw)) {
        matched.push(kw);
        // Multi-word phrases carry higher specificity
        score += kw.includes(' ') ? 2 : 1;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestCategory = category;
      bestMatches = matched;
    }
  }

  const confidence =
    bestScore === 0 ? 35 : Math.min(98, 52 + bestScore * 12);

  const reasoning =
    bestMatches.length > 0
      ? `Matched rule keywords (${bestMatches.slice(0, 4).join(', ')}) for ${bestCategory}.`
      : 'No specialized hazard or IT keywords matched; defaulted to Facilities & Maintenance.';

  return {
    category: bestCategory,
    confidence,
    matchedKeywords: bestMatches,
    reasoning,
  };
}

export interface PriorityBreakdown {
  severityPoints: number;
  affectedPoints: number;
  safetyPoints: number;
  matchedHazards: string[];
  total: number;
  band: 'Critical' | 'High' | 'Moderate' | 'Low';
}

const SEVERITY_BASE_POINTS: Record<SeverityLevel, number> = {
  Low: 15,
  Medium: 35,
  High: 55,
  Critical: 70,
};

export function calculatePriorityScore(input: {
  title: string;
  description: string;
  severity: SeverityLevel;
  affectedCount: number;
}): PriorityBreakdown {
  const severityPoints = SEVERITY_BASE_POINTS[input.severity] ?? 35;
  const safeAffected = Math.max(1, Math.min(5000, Math.round(input.affectedCount || 1)));
  const affectedPoints =
    safeAffected <= 1
      ? 1
      : Math.min(15, Math.round(Math.log2(safeAffected) * 2.5));

  const combined = `${input.title} ${input.description}`.toLowerCase();
  const matchedHazards: string[] = [];
  for (const kw of HAZARD_KEYWORDS) {
    if (combined.includes(kw) && !matchedHazards.includes(kw)) {
      matchedHazards.push(kw);
    }
  }

  const safetyPoints = Math.min(15, matchedHazards.length * 5);
  const total = Math.min(100, severityPoints + affectedPoints + safetyPoints);

  const band: PriorityBreakdown['band'] =
    total >= 80
      ? 'Critical'
      : total >= 65
        ? 'High'
        : total >= 40
          ? 'Moderate'
          : 'Low';

  return {
    severityPoints,
    affectedPoints,
    safetyPoints,
    matchedHazards,
    total,
    band,
  };
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP_WORDS.has(t));
}

function jaccardSimilarity(aTokens: string[], bTokens: string[]): number {
  const aSet = new Set(aTokens);
  const bSet = new Set(bTokens);
  if (aSet.size === 0 || bSet.size === 0) return 0;

  let intersection = 0;
  for (const token of aSet) {
    if (bSet.has(token)) intersection++;
  }
  const union = aSet.size + bSet.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export interface DuplicateCandidateInput {
  id: number;
  trackingId: string;
  title: string;
  description: string;
  location: string;
  status: string;
  createdAt: string | Date;
}

export interface DuplicateMatch {
  id: number;
  trackingId: string;
  title: string;
  location: string;
  status: string;
  similarityScore: number;
  sharedKeywords: string[];
  reason: string;
}

export function detectDuplicates(
  draft: { title: string; description: string; location: string },
  existingReports: DuplicateCandidateInput[],
): DuplicateMatch[] {
  const draftTextTokens = tokenize(`${draft.title} ${draft.description}`);
  const draftLocTokens = tokenize(draft.location);
  if (draftTextTokens.length < 2) return [];

  const matches: DuplicateMatch[] = [];

  for (const report of existingReports) {
    const existingTextTokens = tokenize(`${report.title} ${report.description}`);
    const existingLocTokens = tokenize(report.location);

    const textSim = jaccardSimilarity(draftTextTokens, existingTextTokens);
    const locSim = jaccardSimilarity(draftLocTokens, existingLocTokens);

    // Weighted combination: 75% issue text overlap + 25% location overlap
    const combinedScore = Math.round((textSim * 0.75 + locSim * 0.25) * 100);

    if (combinedScore >= 32) {
      const existingSet = new Set(existingTextTokens);
      const sharedKeywords = Array.from(
        new Set(draftTextTokens.filter((t) => existingSet.has(t))),
      ).slice(0, 5);

      const reason =
        locSim >= 0.5
          ? `Similar issue description at matching location (${report.location})`
          : 'Significant keyword overlap with existing campus report';

      matches.push({
        id: report.id,
        trackingId: report.trackingId,
        title: report.title,
        location: report.location,
        status: report.status,
        similarityScore: combinedScore,
        sharedKeywords,
        reason,
      });
    }
  }

  return matches
    .sort((a, b) => b.similarityScore - a.similarityScore)
    .slice(0, 3);
}

export interface CoordinatorRecord {
  id: number;
  name: string;
  email: string;
  roleType: string;
  department: string;
  title: string;
  active: boolean;
}

export interface CoordinatorProjectRecord {
  id: number;
  coordinatorId: number;
  projectName: string;
  taskTitle: string;
  category: string;
  status: string;
  relatedReportId: number | null;
  dueDate: string | null;
  completedAt: string | Date | null;
}

export interface ReportRecordForMetrics {
  id: number;
  trackingId: string;
  title: string;
  category: string;
  location: string;
  severity: string;
  priorityScore: number;
  status: string;
  assignedCoordinatorId: number | null;
  createdAt: string | Date;
  resolvedAt: string | Date | null;
}

export interface CoordinatorProgressSummary {
  coordinator: CoordinatorRecord;
  roleLabel: string;
  projectsManagedCount: number;
  distinctProjectNames: string[];
  totalTasks: number;
  tasksCompleted: number;
  tasksInProgress: number;
  assignedIssuesCount: number;
  resolvedIssuesCount: number;
  completionRate: number;
  tasks: CoordinatorProjectRecord[];
}

export function computeCoordinatorProgress(
  coordinatorsList: CoordinatorRecord[],
  projectsList: CoordinatorProjectRecord[],
  reportsList: ReportRecordForMetrics[],
): CoordinatorProgressSummary[] {
  return coordinatorsList.map((coord) => {
    const coordTasks = projectsList.filter((p) => p.coordinatorId === coord.id);
    const distinctProjects = Array.from(
      new Set(coordTasks.map((t) => t.projectName.trim()).filter(Boolean)),
    );
    const tasksCompleted = coordTasks.filter(
      (t) => t.status === 'Completed',
    ).length;
    const tasksInProgress = coordTasks.filter(
      (t) => t.status !== 'Completed',
    ).length;

    const assignedReports = reportsList.filter(
      (r) => r.assignedCoordinatorId === coord.id,
    );
    const resolvedReports = assignedReports.filter(
      (r) => r.status === 'Resolved',
    );

    const totalWorkUnits = coordTasks.length + assignedReports.length;
    const completedWorkUnits = tasksCompleted + resolvedReports.length;
    const completionRate =
      totalWorkUnits === 0
        ? 0
        : Math.round((completedWorkUnits / totalWorkUnits) * 100);

    const roleLabel =
      COORDINATOR_ROLE_LABELS[coord.roleType as CoordinatorRoleType] ??
      coord.title;

    return {
      coordinator: coord,
      roleLabel,
      projectsManagedCount: distinctProjects.length,
      distinctProjectNames: distinctProjects,
      totalTasks: coordTasks.length,
      tasksCompleted,
      tasksInProgress,
      assignedIssuesCount: assignedReports.length,
      resolvedIssuesCount: resolvedReports.length,
      completionRate,
      tasks: coordTasks,
    };
  });
}

export interface InsightsSummary {
  totalReports: number;
  openCount: number;
  inProgressCount: number;
  underReviewCount: number;
  resolvedCount: number;
  avgResolutionHours: number | null;
  highPriorityUnresolved: ReportRecordForMetrics[];
  categoryBreakdown: Array<{ category: string; count: number; open: number }>;
  locationHotspots: Array<{ location: string; count: number; avgPriority: number }>;
}

export function computeInsights(
  reportsList: ReportRecordForMetrics[],
): InsightsSummary {
  const openCount = reportsList.filter((r) => r.status === 'Open').length;
  const inProgressCount = reportsList.filter(
    (r) => r.status === 'In Progress',
  ).length;
  const underReviewCount = reportsList.filter(
    (r) => r.status === 'Under Review',
  ).length;
  const resolved = reportsList.filter((r) => r.status === 'Resolved');

  const durationsHours: number[] = [];
  for (const r of resolved) {
    if (r.resolvedAt && r.createdAt) {
      const start = new Date(r.createdAt).getTime();
      const end = new Date(r.resolvedAt).getTime();
      if (end >= start) {
        durationsHours.push((end - start) / (1000 * 60 * 60));
      }
    }
  }

  const avgResolutionHours =
    durationsHours.length > 0
      ? Number(
          (
            durationsHours.reduce((acc, v) => acc + v, 0) /
            durationsHours.length
          ).toFixed(1),
        )
      : null;

  const highPriorityUnresolved = reportsList
    .filter((r) => r.status !== 'Resolved' && r.priorityScore >= 65)
    .sort((a, b) => b.priorityScore - a.priorityScore);

  const catMap = new Map<string, { count: number; open: number }>();
  for (const r of reportsList) {
    const entry = catMap.get(r.category) ?? { count: 0, open: 0 };
    entry.count += 1;
    if (r.status !== 'Resolved') entry.open += 1;
    catMap.set(r.category, entry);
  }
  const categoryBreakdown = Array.from(catMap.entries())
    .map(([category, stats]) => ({ category, ...stats }))
    .sort((a, b) => b.count - a.count);

  const locMap = new Map<string, { count: number; totalPriority: number }>();
  for (const r of reportsList) {
    const entry = locMap.get(r.location) ?? { count: 0, totalPriority: 0 };
    entry.count += 1;
    entry.totalPriority += r.priorityScore;
    locMap.set(r.location, entry);
  }
  const locationHotspots = Array.from(locMap.entries())
    .map(([location, stats]) => ({
      location,
      count: stats.count,
      avgPriority: Math.round(stats.totalPriority / stats.count),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    totalReports: reportsList.length,
    openCount,
    inProgressCount,
    underReviewCount,
    resolvedCount: resolved.length,
    avgResolutionHours,
    highPriorityUnresolved,
    categoryBreakdown,
    locationHotspots,
  };
}

export function generateTrackingId(seedNum?: number): string {
  const year = new Date().getFullYear();
  const suffix =
    typeof seedNum === 'number'
      ? String(seedNum).padStart(4, '0')
      : String(Math.floor(1000 + Math.random() * 9000));
  return `CP-${year}-${suffix}`;
}
