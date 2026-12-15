import 'dotenv/config';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { eq } from 'drizzle-orm';
import firebaseConfig from '../../firebase-applet-config.json';
import { adminAuth } from '../lib/firebase-admin.ts';
import { createPool, db } from './index.ts';

after(async () => {
  await createPool().end();
});
import { coordinatorProjects, reports } from './schema.ts';
import {
  analyzeDraftReport,
  createCoordinatorTask,
  createStudentReport,
  getActivitiesForReport,
  getBootstrapData,
  getReportByTrackingId,
  updateCoordinatorTaskStatus,
  updateReportAsStaff,
} from './queries.ts';

test('firebase-applet-config and Firebase Admin SDK initialize with valid settings', async () => {
  assert.ok(firebaseConfig.projectId && firebaseConfig.projectId !== 'remixed-project-id');
  assert.ok(firebaseConfig.apiKey && firebaseConfig.apiKey.startsWith('AIza'));
  assert.equal(firebaseConfig.authDomain, `${firebaseConfig.projectId}.firebaseapp.com`);
  assert.ok(firebaseConfig.oAuthClientId);

  // Verify adminAuth cleanly rejects malformed ID tokens instead of misconfiguring
  await assert.rejects(async () => {
    await adminAuth.verifyIdToken('invalid.jwt.token');
  });
});

test('bootstrap returns seeded reports, insights, all 3 coordinator tiers, and operational checks', async () => {
  const data = await getBootstrapData();
  assert.ok(data.reports.length >= 3);
  assert.ok(data.insights.totalReports >= 3);

  const roles = new Set(data.coordinatorsProgress.map((c) => c.coordinator.roleType));
  assert.ok(roles.has('student_coordinator'));
  assert.ok(roles.has('deputy_coordinator'));
  assert.ok(roles.has('department_coordinator'));
  assert.ok(data.rulebookChecks.length >= 5);

  // Confirm no leftover hackday/rulebook branding in operational checks
  for (const check of data.rulebookChecks) {
    assert.equal(/hackday|aws\s*×\s*ieee/i.test(check.section), false);
  }
});

test('draft analysis detects classification, priority breakdown, and duplicate against live DB', async () => {
  const analysis = await analyzeDraftReport({
    title: 'Electrical outlet sparks in Science Block Lab 204',
    description: 'Workbench outlet emitting smoke and sparks near computers.',
    location: 'Science Block - Lab 204',
    severity: 'Critical',
    affectedCount: 40,
  });

  assert.equal(analysis.classification.category, 'Electrical & Safety');
  assert.ok(analysis.priority.total >= 80);
  assert.ok(analysis.duplicates.length >= 1);
  assert.equal(analysis.duplicates[0].trackingId, 'CP-2026-1001');
});

test('student report lifecycle: submit -> track -> admin solve -> inspect audit trail -> cleanup', async () => {
  let createdReportId: number | null = null;
  try {
    const created = await createStudentReport({
      title: 'Automated test: Library AC water condensation drip',
      description: 'Water dripping onto study desk near Library East Stairwell.',
      location: 'Central Library - 2nd Floor',
      severity: 'Medium',
      affectedCount: 15,
      reporterName: 'Integration Test Runner',
    });

    createdReportId = created.report.id;
    assert.match(created.report.trackingId, /^CP-\d{4}-\d{4}$/);
    assert.equal(created.report.status, 'Open');

    const tracked = await getReportByTrackingId(created.report.trackingId);
    assert.ok(tracked);
    assert.equal(tracked.report.id, createdReportId);
    assert.equal(tracked.activities.length, 1);

    const solved = await updateReportAsStaff({
      reportId: createdReportId,
      status: 'Resolved',
      assignedDepartment: 'Plumbing & Water',
      note: 'Drain pan cleared and verified dry during automated test.',
      actorName: 'Admin Verifier',
      actorRole: 'admin',
    });

    assert.ok(solved);
    assert.equal(solved.status, 'Resolved');
    assert.ok(solved.resolvedAt !== null);

    const activities = await getActivitiesForReport(createdReportId);
    assert.equal(activities.length, 2);
    assert.equal(activities[0].newStatus, 'Resolved');
  } finally {
    if (createdReportId !== null) {
      await db.delete(reports).where(eq(reports.id, createdReportId));
    }
  }
});

test('coordinator project task lifecycle: create -> complete -> cleanup', async () => {
  const bootstrap = await getBootstrapData();
  const coordinatorId = bootstrap.coordinatorsProgress[0].coordinator.id;

  let createdTaskId: number | null = null;
  try {
    const task = await createCoordinatorTask({
      coordinatorId,
      projectName: 'Integration Test Project',
      taskTitle: 'Verify PostgreSQL task completion persistence',
      category: 'Campus Operations',
      dueDate: '2026-12-20',
    });
    createdTaskId = task.id;
    assert.equal(task.status, 'In Progress');

    const completed = await updateCoordinatorTaskStatus(createdTaskId, 'Completed');
    assert.ok(completed);
    assert.equal(completed.status, 'Completed');
    assert.ok(completed.completedAt !== null);
  } finally {
    if (createdTaskId !== null) {
      await db
        .delete(coordinatorProjects)
        .where(eq(coordinatorProjects.id, createdTaskId));
    }
  }
});
