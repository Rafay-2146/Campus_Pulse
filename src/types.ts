import type {
  ClassificationResult,
  CoordinatorProgressSummary,
  DuplicateMatch,
  InsightsSummary,
  PriorityBreakdown,
} from './lib/intelligence';

export interface ReportItem {
  id: number;
  trackingId: string;
  title: string;
  description: string;
  category: string;
  suggestedCategory: string;
  location: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  affectedCount: number;
  priorityScore: number;
  priorityBreakdown: PriorityBreakdown;
  status: 'Open' | 'In Progress' | 'Under Review' | 'Resolved';
  assignedDepartment: string | null;
  assignedCoordinatorId: number | null;
  assignedCoordinatorName: string | null;
  assignedCoordinatorRole: string | null;
  reporterName: string;
  duplicateOfTrackingId: string | null;
  similarityScore: number;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export interface ActivityLogItem {
  id: number;
  reportId: number;
  previousStatus: string | null;
  newStatus: string;
  note: string;
  actorName: string;
  actorRole: string;
  createdAt: string;
}

export interface RulebookCheckItem {
  id: number;
  code: string;
  section: string;
  requirement: string;
  ownerRole: string;
  isCompleted: boolean;
  evidenceNote: string;
  updatedBy: string | null;
  updatedAt: string;
}

export interface BootstrapPayload {
  reports: ReportItem[];
  insights: InsightsSummary;
  coordinatorsProgress: CoordinatorProgressSummary[];
  rulebookChecks: RulebookCheckItem[];
  recentActivities: ActivityLogItem[];
}

export interface AuthUserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: string;
  department: string | null;
}

export interface DraftAnalysisResponse {
  classification: ClassificationResult;
  priority: PriorityBreakdown;
  duplicates: DuplicateMatch[];
}

export type AppView =
  | 'overview'
  | 'report'
  | 'track'
  | 'coordinators'
  | 'admin';
