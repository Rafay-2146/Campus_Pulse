import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculatePriorityScore,
  classifyIssue,
  computeCoordinatorProgress,
  computeInsights,
  detectDuplicates,
  generateTrackingId,
} from './intelligence';

test('classifyIssue identifies Electrical & Safety issues with matched keywords', () => {
  const result = classifyIssue(
    'Exposed electrical sparks in Lab 204',
    'The wall outlet near the main workbench is emitting smoke and sparks.',
  );
  assert.equal(result.category, 'Electrical & Safety');
  assert.ok(result.confidence >= 70);
  assert.ok(result.matchedKeywords.includes('sparks'));
  assert.ok(result.matchedKeywords.includes('outlet'));
});

test('classifyIssue identifies IT & Wi-Fi issues', () => {
  const result = classifyIssue(
    'Eduroam Wi-Fi router offline in Library',
    'Students cannot connect to the internet portal on the second floor.',
  );
  assert.equal(result.category, 'IT & Wi-Fi');
  assert.ok(result.matchedKeywords.includes('wifi') || result.matchedKeywords.includes('wi-fi'));
});

test('classifyIssue identifies Academic Equipment issues such as failing lecture projectors', () => {
  const result = classifyIssue(
    'Projector bulb failing in Engineering Wing Room 108',
    'The lecture hall projector keeps flickering and shutting off during class.',
  );
  assert.equal(result.category, 'Academic Equipment');
  assert.ok(result.matchedKeywords.includes('projector'));
});

test('calculatePriorityScore produces explainable 0-100 score from severity, affected count, and hazards', () => {
  const low = calculatePriorityScore({
    title: 'Loose chair bolt',
    description: 'One chair in Seminar Room 2 squeaks.',
    severity: 'Low',
    affectedCount: 1,
  });
  assert.equal(low.severityPoints, 15);
  assert.equal(low.safetyPoints, 0);
  assert.ok(low.total < 30);

  const critical = calculatePriorityScore({
    title: 'Exposed live wire causing sparks and smoke',
    description: 'Electrical hazard and emergency risk near main corridor.',
    severity: 'Critical',
    affectedCount: 65,
  });
  assert.equal(critical.severityPoints, 70);
  assert.equal(critical.affectedPoints, 15);
  assert.equal(critical.safetyPoints, 15);
  assert.equal(critical.total, 100);
  assert.equal(critical.band, 'Critical');
});

test('detectDuplicates flags similar reports sharing text and location', () => {
  const existing = [
    {
      id: 1,
      trackingId: 'CP-2026-1001',
      title: 'Exposed electrical sparks in Lab 204',
      description: 'Outlet near workbench is sparking and smoking.',
      location: 'Science Block - Lab 204',
      status: 'Open',
      createdAt: '2026-12-14T10:00:00Z',
    },
    {
      id: 2,
      trackingId: 'CP-2026-1002',
      title: 'Broken projector in Lecture Hall A',
      description: 'HDMI cable not projecting slides.',
      location: 'Main Auditorium',
      status: 'In Progress',
      createdAt: '2026-12-14T11:00:00Z',
    },
  ];

  const matches = detectDuplicates(
    {
      title: 'Electrical sparks from outlet in Lab 204',
      description: 'Workbench outlet has sparks and smoke.',
      location: 'Science Block - Lab 204',
    },
    existing,
  );

  assert.equal(matches.length, 1);
  assert.equal(matches[0].trackingId, 'CP-2026-1001');
  assert.ok(matches[0].similarityScore >= 40);
});

test('computeCoordinatorProgress calculates projects managed and tasks completed for each coordinator role', () => {
  const coordinators = [
    {
      id: 1,
      name: 'Ayesha Khan',
      email: 'ayesha@campus.edu',
      roleType: 'student_coordinator',
      department: 'All Campus',
      title: 'Student Coordinator',
      active: true,
    },
    {
      id: 2,
      name: 'Bilal Ahmed',
      email: 'bilal@campus.edu',
      roleType: 'deputy_coordinator',
      department: 'Operations',
      title: 'Deputy Coordinator',
      active: true,
    },
  ];

  const projects = [
    {
      id: 1,
      coordinatorId: 1,
      projectName: 'Lab Safety Audit',
      taskTitle: 'Inspect Science Block breakers',
      category: 'Infrastructure',
      status: 'Completed',
      relatedReportId: 10,
      dueDate: '2026-12-15',
      completedAt: '2026-12-14T12:00:00Z',
    },
    {
      id: 2,
      coordinatorId: 1,
      projectName: 'Lab Safety Audit',
      taskTitle: 'Sign off safety signage',
      category: 'Infrastructure',
      status: 'In Progress',
      relatedReportId: null,
      dueDate: '2026-12-16',
      completedAt: null,
    },
    {
      id: 3,
      coordinatorId: 1,
      projectName: 'Student Intake Rollout',
      taskTitle: 'Verify tracking ID lookup workflow',
      category: 'Campus Operations',
      status: 'Completed',
      relatedReportId: null,
      dueDate: '2026-12-15',
      completedAt: '2026-12-14T14:00:00Z',
    },
  ];

  const reports = [
    {
      id: 10,
      trackingId: 'CP-2026-1001',
      title: 'Sparks in Lab 204',
      category: 'Electrical & Safety',
      location: 'Science Block',
      severity: 'Critical',
      priorityScore: 95,
      status: 'Resolved',
      assignedCoordinatorId: 1,
      createdAt: '2026-12-14T08:00:00Z',
      resolvedAt: '2026-12-14T12:00:00Z',
    },
  ];

  const summary = computeCoordinatorProgress(coordinators, projects, reports);
  assert.equal(summary[0].projectsManagedCount, 2); // 2 distinct projects
  assert.equal(summary[0].totalTasks, 3);
  assert.equal(summary[0].tasksCompleted, 2);
  assert.equal(summary[0].assignedIssuesCount, 1);
  assert.equal(summary[0].resolvedIssuesCount, 1);
  assert.equal(summary[0].completionRate, 75); // 3 of 4 work units completed
  assert.equal(summary[1].projectsManagedCount, 0);
});

test('computeInsights computes resolution performance and unresolved high-priority queue', () => {
  const insights = computeInsights([
    {
      id: 1,
      trackingId: 'CP-2026-1001',
      title: 'Power trip in Block C',
      category: 'Electrical & Safety',
      location: 'Block C',
      severity: 'Critical',
      priorityScore: 92,
      status: 'Open',
      assignedCoordinatorId: null,
      createdAt: '2026-12-14T08:00:00Z',
      resolvedAt: null,
    },
    {
      id: 2,
      trackingId: 'CP-2026-1002',
      title: 'Water pipe leak',
      category: 'Plumbing & Water',
      location: 'Hostel B',
      severity: 'High',
      priorityScore: 72,
      status: 'Resolved',
      assignedCoordinatorId: 1,
      createdAt: '2026-12-14T08:00:00Z',
      resolvedAt: '2026-12-14T14:00:00Z',
    },
  ]);

  assert.equal(insights.totalReports, 2);
  assert.equal(insights.openCount, 1);
  assert.equal(insights.resolvedCount, 1);
  assert.equal(insights.avgResolutionHours, 6);
  assert.equal(insights.highPriorityUnresolved.length, 1);
  assert.equal(insights.highPriorityUnresolved[0].trackingId, 'CP-2026-1001');
});

test('generateTrackingId formats tracking IDs consistently', () => {
  const id = generateTrackingId(42);
  assert.match(id, /^CP-\d{4}-0042$/);
});
