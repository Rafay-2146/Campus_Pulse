import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull(),
  role: text('role').notNull().default('student'),
  department: text('department'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const coordinators = pgTable('coordinators', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  roleType: text('role_type').notNull(), // 'student_coordinator' | 'deputy_coordinator' | 'department_coordinator'
  department: text('department').notNull(),
  title: text('title').notNull(),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const reports = pgTable('reports', {
  id: serial('id').primaryKey(),
  trackingId: text('tracking_id').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  suggestedCategory: text('suggested_category').notNull(),
  location: text('location').notNull(),
  severity: text('severity').notNull(), // 'Low' | 'Medium' | 'High' | 'Critical'
  affectedCount: integer('affected_count').notNull().default(1),
  priorityScore: integer('priority_score').notNull(),
  priorityBreakdown: text('priority_breakdown').notNull(),
  status: text('status').notNull().default('Open'), // 'Open' | 'In Progress' | 'Under Review' | 'Resolved'
  assignedDepartment: text('assigned_department'),
  assignedCoordinatorId: integer('assigned_coordinator_id').references(
    () => coordinators.id,
    { onDelete: 'set null' },
  ),
  reporterName: text('reporter_name').notNull().default('Anonymous Student'),
  reporterEmail: text('reporter_email'),
  duplicateOfTrackingId: text('duplicate_of_tracking_id'),
  similarityScore: integer('similarity_score').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  resolvedAt: timestamp('resolved_at'),
});

export const activityLogs = pgTable('activity_logs', {
  id: serial('id').primaryKey(),
  reportId: integer('report_id')
    .references(() => reports.id, { onDelete: 'cascade' })
    .notNull(),
  previousStatus: text('previous_status'),
  newStatus: text('new_status').notNull(),
  note: text('note').notNull(),
  actorName: text('actor_name').notNull(),
  actorRole: text('actor_role').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const coordinatorProjects = pgTable('coordinator_projects', {
  id: serial('id').primaryKey(),
  coordinatorId: integer('coordinator_id')
    .references(() => coordinators.id, { onDelete: 'cascade' })
    .notNull(),
  projectName: text('project_name').notNull(),
  taskTitle: text('task_title').notNull(),
  category: text('category').notNull().default('Issue Resolution'),
  status: text('status').notNull().default('In Progress'), // 'Planned' | 'In Progress' | 'Completed'
  relatedReportId: integer('related_report_id').references(() => reports.id, {
    onDelete: 'set null',
  }),
  dueDate: text('due_date'),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const rulebookChecks = pgTable('rulebook_checks', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  section: text('section').notNull(),
  requirement: text('requirement').notNull(),
  ownerRole: text('owner_role').notNull(),
  isCompleted: boolean('is_completed').notNull().default(false),
  evidenceNote: text('evidence_note').notNull(),
  updatedBy: text('updated_by'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const coordinatorsRelations = relations(coordinators, ({ many }) => ({
  reports: many(reports),
  projects: many(coordinatorProjects),
}));

export const reportsRelations = relations(reports, ({ one, many }) => ({
  coordinator: one(coordinators, {
    fields: [reports.assignedCoordinatorId],
    references: [coordinators.id],
  }),
  activities: many(activityLogs),
}));

export const activityLogsRelations = relations(activityLogs, ({ one }) => ({
  report: one(reports, {
    fields: [activityLogs.reportId],
    references: [reports.id],
  }),
}));

export const coordinatorProjectsRelations = relations(
  coordinatorProjects,
  ({ one }) => ({
    coordinator: one(coordinators, {
      fields: [coordinatorProjects.coordinatorId],
      references: [coordinators.id],
    }),
    report: one(reports, {
      fields: [coordinatorProjects.relatedReportId],
      references: [reports.id],
    }),
  }),
);
