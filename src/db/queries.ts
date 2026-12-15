import { desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  activityLogs,
  coordinatorProjects,
  coordinators,
  reports,
  rulebookChecks,
  users,
} from './schema.ts';
import {
  calculatePriorityScore,
  classifyIssue,
  computeCoordinatorProgress,
  computeInsights,
  detectDuplicates,
  generateTrackingId,
  type SeverityLevel,
} from '../lib/intelligence.ts';

const OWNER_ADMIN_EMAIL = 'a.rafay2146@gmail.com';

let seedInitPromise: Promise<void> | null = null;

export async function ensureInitialSeed(): Promise<void> {
  if (!seedInitPromise) {
    seedInitPromise = (async () => {
      try {
        const existingCoords = await db
          .select({ id: coordinators.id })
          .from(coordinators)
          .limit(1);

        if (existingCoords.length > 0) {
          return;
        }

        const insertedCoords = await db
          .insert(coordinators)
          .values([
            {
              name: 'Ayesha Malik',
              email: 'ayesha.studentcoord@campuspulse.edu',
              roleType: 'student_coordinator',
              department: 'All Campus Operations',
              title: 'Lead Student Coordinator',
              active: true,
            },
            {
              name: 'Hamza Tariq',
              email: 'hamza.deputy@campuspulse.edu',
              roleType: 'deputy_coordinator',
              department: 'Operations & Compliance',
              title: 'Deputy Coordinator',
              active: true,
            },
            {
              name: 'Dr. Sanaullah Qureshi',
              email: 'sanaullah.elec@campuspulse.edu',
              roleType: 'department_coordinator',
              department: 'Electrical & Safety',
              title: 'Department Coordinator — Electrical & Safety',
              active: true,
            },
            {
              name: 'Zainab Raza',
              email: 'zainab.it@campuspulse.edu',
              roleType: 'department_coordinator',
              department: 'IT & Wi-Fi',
              title: 'Department Coordinator — IT & Network',
              active: true,
            },
          ])
          .returning();

        const studentCoord = insertedCoords[0];
        const deputyCoord = insertedCoords[1];
        const elecCoord = insertedCoords[2];
        const itCoord = insertedCoords[3];

        const now = Date.now();
        const hoursAgo = (h: number) => new Date(now - h * 60 * 60 * 1000);

        const sampleDrafts: Array<{
          trackingId: string;
          title: string;
          description: string;
          location: string;
          severity: SeverityLevel;
          affectedCount: number;
          status: string;
          assignedDepartment: string;
          assignedCoordinatorId: number;
          reporterName: string;
          createdAt: Date;
          resolvedAt: Date | null;
        }> = [
          {
            trackingId: 'CP-2026-1001',
            title: 'Exposed electrical sparks near Science Block Lab 204',
            description:
              'Wall power outlet next to workbench 3 emitted visible sparks and slight burning smoke odor when lab equipment started.',
            location: 'Science Block - Lab 204',
            severity: 'Critical',
            affectedCount: 45,
            status: 'In Progress',
            assignedDepartment: 'Electrical & Safety',
            assignedCoordinatorId: elecCoord.id,
            reporterName: 'Muhammad Usman (CS-24)',
            createdAt: hoursAgo(14),
            resolvedAt: null,
          },
          {
            trackingId: 'CP-2026-1002',
            title: 'Eduroam Wi-Fi router dropping connections on Library 2nd Floor',
            description:
              'Students preparing project submissions experience disconnects every 5 minutes near the quiet study wing.',
            location: 'Central Library - 2nd Floor',
            severity: 'High',
            affectedCount: 120,
            status: 'Open',
            assignedDepartment: 'IT & Wi-Fi',
            assignedCoordinatorId: itCoord.id,
            reporterName: 'Fatima Noor (SE-25)',
            createdAt: hoursAgo(6),
            resolvedAt: null,
          },
          {
            trackingId: 'CP-2026-1003',
            title: 'Leaking drinking water cooler pipe in Main Canteen',
            description:
              'Water pipe under the east drinking water dispenser is leaking onto the walkway, creating a slip risk.',
            location: 'Student Center - Main Canteen',
            severity: 'Medium',
            affectedCount: 30,
            status: 'Resolved',
            assignedDepartment: 'Plumbing & Water',
            assignedCoordinatorId: deputyCoord.id,
            reporterName: 'Ali Hassan (EE-23)',
            createdAt: hoursAgo(22),
            resolvedAt: hoursAgo(17.5),
          },
        ];

        const insertedReports = [];
        for (const item of sampleDrafts) {
          const classification = classifyIssue(item.title, item.description);
          const priority = calculatePriorityScore({
            title: item.title,
            description: item.description,
            severity: item.severity,
            affectedCount: item.affectedCount,
          });

          const [created] = await db
            .insert(reports)
            .values({
              trackingId: item.trackingId,
              title: item.title,
              description: item.description,
              category: classification.category,
              suggestedCategory: classification.category,
              location: item.location,
              severity: item.severity,
              affectedCount: item.affectedCount,
              priorityScore: priority.total,
              priorityBreakdown: JSON.stringify(priority),
              status: item.status,
              assignedDepartment: item.assignedDepartment,
              assignedCoordinatorId: item.assignedCoordinatorId,
              reporterName: item.reporterName,
              duplicateOfTrackingId: null,
              similarityScore: 0,
              createdAt: item.createdAt,
              updatedAt: item.resolvedAt ?? item.createdAt,
              resolvedAt: item.resolvedAt,
            })
            .returning();
          insertedReports.push(created);
        }

        await db.insert(activityLogs).values([
          {
            reportId: insertedReports[0].id,
            previousStatus: null,
            newStatus: 'Open',
            note: 'Report submitted by student via CampusPulse portal. Auto-classified as Electrical & Safety.',
            actorName: 'Muhammad Usman (CS-24)',
            actorRole: 'Student',
            createdAt: hoursAgo(14),
          },
          {
            reportId: insertedReports[0].id,
            previousStatus: 'Open',
            newStatus: 'In Progress',
            note: 'Breaker isolated and electrician dispatched to Lab 204 for outlet replacement.',
            actorName: elecCoord.name,
            actorRole: 'Department Coordinator',
            createdAt: hoursAgo(11),
          },
          {
            reportId: insertedReports[1].id,
            previousStatus: null,
            newStatus: 'Open',
            note: 'Report submitted and routed to IT & Network coordinator.',
            actorName: 'Fatima Noor (SE-25)',
            actorRole: 'Student',
            createdAt: hoursAgo(6),
          },
          {
            reportId: insertedReports[2].id,
            previousStatus: null,
            newStatus: 'Open',
            note: 'Report logged for Main Canteen water dispenser leak.',
            actorName: 'Ali Hassan (EE-23)',
            actorRole: 'Student',
            createdAt: hoursAgo(22),
          },
          {
            reportId: insertedReports[2].id,
            previousStatus: 'Open',
            newStatus: 'Resolved',
            note: 'Faulty valve gasket replaced and floor dried. Verified safe by Deputy Coordinator.',
            actorName: deputyCoord.name,
            actorRole: 'Deputy Coordinator',
            createdAt: hoursAgo(17.5),
          },
        ]);

        await db.insert(coordinatorProjects).values([
          {
            coordinatorId: studentCoord.id,
            projectName: 'Student Intake & Tracking Rollout',
            taskTitle: 'Validate student issue intake and tracking ID workflow',
            category: 'Campus Operations',
            status: 'Completed',
            relatedReportId: null,
            dueDate: '2026-12-15',
            completedAt: hoursAgo(10),
          },
          {
            coordinatorId: studentCoord.id,
            projectName: 'Student Intake & Tracking Rollout',
            taskTitle: 'Collect feedback from Science and Library student reps',
            category: 'Campus Operations',
            status: 'Completed',
            relatedReportId: null,
            dueDate: '2026-12-15',
            completedAt: hoursAgo(5),
          },
          {
            coordinatorId: studentCoord.id,
            projectName: 'Student Outreach & Onboarding',
            taskTitle: 'Publish QR issue-reporting posters across Science & Library blocks',
            category: 'Campus Operations',
            status: 'In Progress',
            relatedReportId: null,
            dueDate: '2026-12-16',
            completedAt: null,
          },
          {
            coordinatorId: deputyCoord.id,
            projectName: 'Canteen & Common Area Safety',
            taskTitle: 'Resolve Main Canteen water cooler leak and hazard signage',
            category: 'Issue Resolution',
            status: 'Completed',
            relatedReportId: insertedReports[2].id,
            dueDate: '2026-12-14',
            completedAt: hoursAgo(17.5),
          },
          {
            coordinatorId: deputyCoord.id,
            projectName: 'Campus SLA & Governance Audit',
            taskTitle: 'Audit weekly response times and duplicate report merges',
            category: 'Governance & SLA',
            status: 'Completed',
            relatedReportId: null,
            dueDate: '2026-12-15',
            completedAt: hoursAgo(4),
          },
          {
            coordinatorId: deputyCoord.id,
            projectName: 'Cross-Department SLA Monitoring',
            taskTitle: 'Review unresolved high-priority incidents above score 70',
            category: 'Campus Operations',
            status: 'In Progress',
            relatedReportId: insertedReports[0].id,
            dueDate: '2026-12-15',
            completedAt: null,
          },
          {
            coordinatorId: elecCoord.id,
            projectName: 'Science Block Electrical Safety',
            taskTitle: 'Replace sparking outlet and test Lab 204 circuit breaker load',
            category: 'Issue Resolution',
            status: 'In Progress',
            relatedReportId: insertedReports[0].id,
            dueDate: '2026-12-15',
            completedAt: null,
          },
          {
            coordinatorId: elecCoord.id,
            projectName: 'Science Block Electrical Safety',
            taskTitle: 'Complete thermal inspection of Block B distribution panels',
            category: 'Infrastructure',
            status: 'Completed',
            relatedReportId: null,
            dueDate: '2026-12-14',
            completedAt: hoursAgo(20),
          },
          {
            coordinatorId: itCoord.id,
            projectName: 'Library Wi-Fi Stability Upgrade',
            taskTitle: 'Diagnose 2nd-floor access point packet loss during peak hours',
            category: 'Issue Resolution',
            status: 'In Progress',
            relatedReportId: insertedReports[1].id,
            dueDate: '2026-12-15',
            completedAt: null,
          },
          {
            coordinatorId: itCoord.id,
            projectName: 'Campus Portal Reliability',
            taskTitle: 'Verify PostgreSQL persistence and role-protected staff routes',
            category: 'Infrastructure',
            status: 'Completed',
            relatedReportId: null,
            dueDate: '2026-12-14',
            completedAt: hoursAgo(8),
          },
        ]);

        await db.insert(rulebookChecks).values([
          {
            code: 'OPS-01',
            section: '1. Critical Hazard Escalation',
            requirement:
              'All reports scored 80+ must be triaged and assigned to a Department Coordinator within 2 hours.',
            ownerRole: 'student_coordinator',
            isCompleted: true,
            evidenceNote:
              'Lab 204 electrical hazard (99/100) assigned to Electrical & Safety lead.',
            updatedBy: 'Ayesha Malik',
          },
          {
            code: 'OPS-02',
            section: '2. Duplicate Report Consolidation',
            requirement:
              'Incoming reports sharing location and keywords are flagged before duplicate work orders are dispatched.',
            ownerRole: 'deputy_coordinator',
            isCompleted: true,
            evidenceNote:
              'Live similarity scan warns students and links matching tracking IDs.',
            updatedBy: 'Hamza Tariq',
          },
          {
            code: 'OPS-03',
            section: '3. Weekly Lab Safety Walkthrough',
            requirement:
              'Science and Engineering blocks inspected weekly for exposed wiring and breaker load compliance.',
            ownerRole: 'department_coordinator',
            isCompleted: true,
            evidenceNote:
              'Block B thermal panel inspection completed and logged.',
            updatedBy: 'Dr. Sanaullah Qureshi',
          },
          {
            code: 'OPS-04',
            section: '4. Wi-Fi & Network Uptime Check',
            requirement:
              'Peak-hour wireless stability verified in Central Library and study halls.',
            ownerRole: 'department_coordinator',
            isCompleted: false,
            evidenceNote:
              '2nd-floor Library access point diagnostics currently in progress (CP-2026-1002).',
            updatedBy: 'Zainab Raza',
          },
          {
            code: 'OPS-05',
            section: '5. Student Status Transparency',
            requirement:
              'Every resolved incident includes a verified administrative activity note visible by Tracking ID.',
            ownerRole: 'deputy_coordinator',
            isCompleted: true,
            evidenceNote:
              'All status updates require an activity note recorded with timestamp and coordinator identity.',
            updatedBy: 'Hamza Tariq',
          },
        ]);
      } catch (error) {
        seedInitPromise = null;
        throw error;
      }
    })();
  }
  return seedInitPromise;
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName: string,
) {
  try {
    await ensureInitialSeed();
    const normalizedEmail = email.trim().toLowerCase();

    let defaultRole = 'student';
    let defaultDepartment: string | null = null;

    if (normalizedEmail === OWNER_ADMIN_EMAIL) {
      defaultRole = 'admin';
      defaultDepartment = 'All Campus';
    } else {
      const matchedCoord = await db
        .select()
        .from(coordinators)
        .where(sql`lower(${coordinators.email}) = ${normalizedEmail}`)
        .limit(1);

      if (matchedCoord.length > 0) {
        defaultRole = matchedCoord[0].roleType;
        defaultDepartment = matchedCoord[0].department;
      }
    }

    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (existing.length > 0) {
      const updated = await db
        .update(users)
        .set({
          email,
          displayName,
          // Ensure the owner email always retains admin if previously created
          ...(normalizedEmail === OWNER_ADMIN_EMAIL ? { role: 'admin' } : {}),
        })
        .where(eq(users.uid, uid))
        .returning();
      return updated[0];
    }

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName,
        role: defaultRole,
        department: defaultDepartment,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, displayName },
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Unable to verify user profile. Please try again.', {
      cause: error,
    });
  }
}

export async function getBootstrapData() {
  try {
    await ensureInitialSeed();

    const [allReports, allCoords, allProjects, allRulebook, allActivities] =
      await Promise.all([
        db.select().from(reports).orderBy(desc(reports.createdAt)),
        db.select().from(coordinators).orderBy(coordinators.id),
        db
          .select()
          .from(coordinatorProjects)
          .orderBy(desc(coordinatorProjects.createdAt)),
        db.select().from(rulebookChecks).orderBy(rulebookChecks.code),
        db
          .select()
          .from(activityLogs)
          .orderBy(desc(activityLogs.createdAt))
          .limit(30),
      ]);

    const coordMap = new Map(allCoords.map((c) => [c.id, c]));

    const safeReports = allReports.map((r) => ({
      id: r.id,
      trackingId: r.trackingId,
      title: r.title,
      description: r.description,
      category: r.category,
      suggestedCategory: r.suggestedCategory,
      location: r.location,
      severity: r.severity,
      affectedCount: r.affectedCount,
      priorityScore: r.priorityScore,
      priorityBreakdown: JSON.parse(r.priorityBreakdown),
      status: r.status,
      assignedDepartment: r.assignedDepartment,
      assignedCoordinatorId: r.assignedCoordinatorId,
      assignedCoordinatorName: r.assignedCoordinatorId
        ? coordMap.get(r.assignedCoordinatorId)?.name ?? null
        : null,
      assignedCoordinatorRole: r.assignedCoordinatorId
        ? coordMap.get(r.assignedCoordinatorId)?.title ?? null
        : null,
      reporterName: r.reporterName,
      duplicateOfTrackingId: r.duplicateOfTrackingId,
      similarityScore: r.similarityScore,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
      resolvedAt: r.resolvedAt,
    }));

    const insights = computeInsights(allReports);
    const coordinatorsProgress = computeCoordinatorProgress(
      allCoords,
      allProjects,
      allReports,
    );

    return {
      reports: safeReports,
      insights,
      coordinatorsProgress,
      rulebookChecks: allRulebook,
      recentActivities: allActivities,
    };
  } catch (error) {
    console.error('Failed to load bootstrap dashboard data:', error);
    throw new Error('Unable to load campus data from the database.', {
      cause: error,
    });
  }
}

export async function analyzeDraftReport(input: {
  title: string;
  description: string;
  location: string;
  severity: SeverityLevel;
  affectedCount: number;
}) {
  try {
    await ensureInitialSeed();
    const existing = await db
      .select({
        id: reports.id,
        trackingId: reports.trackingId,
        title: reports.title,
        description: reports.description,
        location: reports.location,
        status: reports.status,
        createdAt: reports.createdAt,
      })
      .from(reports)
      .orderBy(desc(reports.createdAt))
      .limit(100);

    const classification = classifyIssue(input.title, input.description);
    const priority = calculatePriorityScore({
      title: input.title,
      description: input.description,
      severity: input.severity,
      affectedCount: input.affectedCount,
    });
    const duplicates = detectDuplicates(
      {
        title: input.title,
        description: input.description,
        location: input.location,
      },
      existing,
    );

    return { classification, priority, duplicates };
  } catch (error) {
    console.error('Failed to analyze report draft:', error);
    throw new Error('Unable to run duplicate and priority analysis.', {
      cause: error,
    });
  }
}

export async function createStudentReport(input: {
  title: string;
  description: string;
  category?: string;
  location: string;
  severity: SeverityLevel;
  affectedCount: number;
  reporterName?: string;
  reporterEmail?: string;
}) {
  try {
    await ensureInitialSeed();
    const existing = await db
      .select({
        id: reports.id,
        trackingId: reports.trackingId,
        title: reports.title,
        description: reports.description,
        location: reports.location,
        status: reports.status,
        createdAt: reports.createdAt,
      })
      .from(reports)
      .orderBy(desc(reports.createdAt))
      .limit(100);

    const classification = classifyIssue(input.title, input.description);
    const priority = calculatePriorityScore({
      title: input.title,
      description: input.description,
      severity: input.severity,
      affectedCount: input.affectedCount,
    });
    const duplicates = detectDuplicates(
      {
        title: input.title,
        description: input.description,
        location: input.location,
      },
      existing,
    );

    const chosenCategory =
      input.category && input.category.trim()
        ? input.category.trim()
        : classification.category;

    // Generate unique tracking ID
    let trackingId = generateTrackingId();
    for (let attempt = 0; attempt < 5; attempt++) {
      const collision = await db
        .select({ id: reports.id })
        .from(reports)
        .where(eq(reports.trackingId, trackingId))
        .limit(1);
      if (collision.length === 0) break;
      trackingId = generateTrackingId();
    }

    const topDuplicate = duplicates[0] ?? null;

    // Auto-route to matching department coordinator if available
    const matchingCoords = await db
      .select()
      .from(coordinators)
      .where(eq(coordinators.department, chosenCategory))
      .limit(1);
    const assignedCoord = matchingCoords[0] ?? null;

    const reporterDisplay =
      input.reporterName && input.reporterName.trim()
        ? input.reporterName.trim()
        : 'Anonymous Student';

    const [created] = await db
      .insert(reports)
      .values({
        trackingId,
        title: input.title.trim(),
        description: input.description.trim(),
        category: chosenCategory,
        suggestedCategory: classification.category,
        location: input.location.trim(),
        severity: input.severity,
        affectedCount: input.affectedCount,
        priorityScore: priority.total,
        priorityBreakdown: JSON.stringify(priority),
        status: 'Open',
        assignedDepartment: chosenCategory,
        assignedCoordinatorId: assignedCoord ? assignedCoord.id : null,
        reporterName: reporterDisplay,
        reporterEmail: input.reporterEmail?.trim() || null,
        duplicateOfTrackingId: topDuplicate ? topDuplicate.trackingId : null,
        similarityScore: topDuplicate ? topDuplicate.similarityScore : 0,
      })
      .returning();

    await db.insert(activityLogs).values({
      reportId: created.id,
      previousStatus: null,
      newStatus: 'Open',
      note: topDuplicate
        ? `Submitted by ${reporterDisplay}. Flagged as potential match (${topDuplicate.similarityScore}%) with ${topDuplicate.trackingId}.`
        : `Submitted by ${reporterDisplay}. Explainable priority score: ${priority.total}/100 (${priority.band}).`,
      actorName: reporterDisplay,
      actorRole: 'Student',
    });

    return {
      report: {
        ...created,
        priorityBreakdown: priority,
        assignedCoordinatorName: assignedCoord?.name ?? null,
      },
      classification,
      priority,
      duplicates,
    };
  } catch (error) {
    console.error('Failed to create student report:', error);
    throw new Error('Could not save your report. Please try again.', {
      cause: error,
    });
  }
}

export async function getReportByTrackingId(trackingId: string) {
  try {
    await ensureInitialSeed();
    const cleaned = trackingId.trim().toUpperCase();
    const found = await db
      .select()
      .from(reports)
      .where(sql`upper(${reports.trackingId}) = ${cleaned}`)
      .limit(1);

    if (found.length === 0) {
      return null;
    }

    const r = found[0];
    const [logs, coord] = await Promise.all([
      db
        .select()
        .from(activityLogs)
        .where(eq(activityLogs.reportId, r.id))
        .orderBy(desc(activityLogs.createdAt)),
      r.assignedCoordinatorId
        ? db
            .select()
            .from(coordinators)
            .where(eq(coordinators.id, r.assignedCoordinatorId))
            .limit(1)
        : Promise.resolve([]),
    ]);

    return {
      report: {
        id: r.id,
        trackingId: r.trackingId,
        title: r.title,
        description: r.description,
        category: r.category,
        suggestedCategory: r.suggestedCategory,
        location: r.location,
        severity: r.severity,
        affectedCount: r.affectedCount,
        priorityScore: r.priorityScore,
        priorityBreakdown: JSON.parse(r.priorityBreakdown),
        status: r.status,
        assignedDepartment: r.assignedDepartment,
        assignedCoordinatorId: r.assignedCoordinatorId,
        assignedCoordinatorName: coord[0]?.name ?? null,
        assignedCoordinatorRole: coord[0]?.title ?? null,
        reporterName: r.reporterName,
        duplicateOfTrackingId: r.duplicateOfTrackingId,
        similarityScore: r.similarityScore,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        resolvedAt: r.resolvedAt,
      },
      activities: logs,
    };
  } catch (error) {
    console.error('Failed to track report:', error);
    throw new Error('Unable to retrieve report status right now.', {
      cause: error,
    });
  }
}

export async function updateReportAsStaff(input: {
  reportId: number;
  status: string;
  assignedDepartment?: string | null;
  assignedCoordinatorId?: number | null;
  note: string;
  actorName: string;
  actorRole: string;
}) {
  try {
    const existing = await db
      .select()
      .from(reports)
      .where(eq(reports.id, input.reportId))
      .limit(1);

    if (existing.length === 0) {
      return null;
    }

    const current = existing[0];
    const now = new Date();
    const resolvedAt =
      input.status === 'Resolved'
        ? current.resolvedAt ?? now
        : null;

    const [updated] = await db
      .update(reports)
      .set({
        status: input.status,
        assignedDepartment:
          input.assignedDepartment !== undefined
            ? input.assignedDepartment
            : current.assignedDepartment,
        assignedCoordinatorId:
          input.assignedCoordinatorId !== undefined
            ? input.assignedCoordinatorId
            : current.assignedCoordinatorId,
        updatedAt: now,
        resolvedAt,
      })
      .where(eq(reports.id, input.reportId))
      .returning();

    await db.insert(activityLogs).values({
      reportId: current.id,
      previousStatus: current.status,
      newStatus: input.status,
      note: input.note.trim(),
      actorName: input.actorName,
      actorRole: input.actorRole,
    });

    return updated;
  } catch (error) {
    console.error('Failed to update report:', error);
    throw new Error('Unable to update the report in the database.', {
      cause: error,
    });
  }
}

export async function createCoordinatorTask(input: {
  coordinatorId: number;
  projectName: string;
  taskTitle: string;
  category: string;
  dueDate?: string;
  relatedReportId?: number | null;
}) {
  try {
    const [created] = await db
      .insert(coordinatorProjects)
      .values({
        coordinatorId: input.coordinatorId,
        projectName: input.projectName.trim(),
        taskTitle: input.taskTitle.trim(),
        category: input.category.trim() || 'Campus Operations',
        status: 'In Progress',
        dueDate: input.dueDate || null,
        relatedReportId: input.relatedReportId ?? null,
      })
      .returning();
    return created;
  } catch (error) {
    console.error('Failed to create coordinator task:', error);
    throw new Error('Unable to save coordinator project task.', {
      cause: error,
    });
  }
}

export async function updateCoordinatorTaskStatus(
  taskId: number,
  status: string,
) {
  try {
    const [updated] = await db
      .update(coordinatorProjects)
      .set({
        status,
        completedAt: status === 'Completed' ? new Date() : null,
      })
      .where(eq(coordinatorProjects.id, taskId))
      .returning();
    return updated ?? null;
  } catch (error) {
    console.error('Failed to update coordinator task:', error);
    throw new Error('Unable to update coordinator task status.', {
      cause: error,
    });
  }
}

export async function updateRulebookCheck(input: {
  checkId: number;
  isCompleted: boolean;
  evidenceNote: string;
  updatedBy: string;
}) {
  try {
    const [updated] = await db
      .update(rulebookChecks)
      .set({
        isCompleted: input.isCompleted,
        evidenceNote: input.evidenceNote.trim(),
        updatedBy: input.updatedBy,
        updatedAt: new Date(),
      })
      .where(eq(rulebookChecks.id, input.checkId))
      .returning();
    return updated ?? null;
  } catch (error) {
    console.error('Failed to update rulebook check:', error);
    throw new Error('Unable to update rulebook compliance check.', {
      cause: error,
    });
  }
}

export async function listUsers() {
  try {
    return await db
      .select({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        department: users.department,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt));
  } catch (error) {
    console.error('Failed to list users:', error);
    throw new Error('Unable to load user directory.', { cause: error });
  }
}

export async function updateUserRole(userId: number, role: string) {
  try {
    const [updated] = await db
      .update(users)
      .set({ role })
      .where(eq(users.id, userId))
      .returning({
        id: users.id,
        email: users.email,
        displayName: users.displayName,
        role: users.role,
        department: users.department,
      });
    return updated ?? null;
  } catch (error) {
    console.error('Failed to update user role:', error);
    throw new Error('Unable to update user role.', { cause: error });
  }
}

export async function getActivitiesForReport(reportId: number) {
  try {
    return await db
      .select()
      .from(activityLogs)
      .where(eq(activityLogs.reportId, reportId))
      .orderBy(desc(activityLogs.createdAt));
  } catch (error) {
    console.error('Failed to fetch activity logs for report:', error);
    throw new Error('Unable to load activity history.', { cause: error });
  }
}
