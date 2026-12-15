import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  analyzeDraftReport,
  createCoordinatorTask,
  createStudentReport,
  getActivitiesForReport,
  getBootstrapData,
  getReportByTrackingId,
  listUsers,
  updateCoordinatorTaskStatus,
  updateReportAsStaff,
  updateRulebookCheck,
  updateUserRole,
} from './src/db/queries.ts';
import {
  ISSUE_CATEGORIES,
  REPORT_STATUSES,
  SEVERITY_LEVELS,
  type SeverityLevel,
} from './src/lib/intelligence.ts';
import {
  requireAuth,
  requireStaffRole,
  type AuthRequest,
} from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_SEVERITIES = new Set<string>(SEVERITY_LEVELS);
const ALLOWED_STATUSES = new Set<string>(REPORT_STATUSES);
const ALLOWED_CATEGORIES = new Set<string>(ISSUE_CATEGORIES);
const ALLOWED_TASK_STATUSES = new Set(['Planned', 'In Progress', 'Completed']);
const ALLOWED_USER_ROLES = new Set([
  'admin',
  'student_coordinator',
  'deputy_coordinator',
  'department_coordinator',
  'student',
]);

async function startServer() {
  const app = express();
  const port = 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/bootstrap', async (_req, res) => {
    try {
      const data = await getBootstrapData();
      res.json(data);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Failed to load dashboard data';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/reports/analyze', async (req, res) => {
    try {
      const title = typeof req.body?.title === 'string' ? req.body.title : '';
      const description =
        typeof req.body?.description === 'string' ? req.body.description : '';
      const location =
        typeof req.body?.location === 'string' ? req.body.location : '';
      const severityRaw =
        typeof req.body?.severity === 'string' ? req.body.severity : 'Medium';
      const severity: SeverityLevel = ALLOWED_SEVERITIES.has(severityRaw)
        ? (severityRaw as SeverityLevel)
        : 'Medium';
      const affectedCount = Number(req.body?.affectedCount ?? 1);

      const analysis = await analyzeDraftReport({
        title,
        description,
        location,
        severity,
        affectedCount: Number.isFinite(affectedCount) ? affectedCount : 1,
      });

      res.json(analysis);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Failed to analyze report';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/reports', async (req, res) => {
    try {
      const title =
        typeof req.body?.title === 'string' ? req.body.title.trim() : '';
      const description =
        typeof req.body?.description === 'string'
          ? req.body.description.trim()
          : '';
      const location =
        typeof req.body?.location === 'string' ? req.body.location.trim() : '';
      const severityRaw =
        typeof req.body?.severity === 'string' ? req.body.severity : '';
      const categoryRaw =
        typeof req.body?.category === 'string' ? req.body.category.trim() : '';
      const affectedCount = Number(req.body?.affectedCount ?? 1);
      const reporterName =
        typeof req.body?.reporterName === 'string'
          ? req.body.reporterName.trim().slice(0, 80)
          : undefined;
      const reporterEmail =
        typeof req.body?.reporterEmail === 'string'
          ? req.body.reporterEmail.trim().slice(0, 120)
          : undefined;

      if (title.length < 5 || title.length > 160) {
        res.status(400).json({
          error: 'Please enter a descriptive title between 5 and 160 characters.',
        });
        return;
      }
      if (description.length < 10 || description.length > 2000) {
        res.status(400).json({
          error:
            'Please provide issue details between 10 and 2000 characters.',
        });
        return;
      }
      if (location.length < 2 || location.length > 120) {
        res.status(400).json({
          error: 'Please specify a valid campus location (e.g., Science Block - Lab 204).',
        });
        return;
      }
      if (!ALLOWED_SEVERITIES.has(severityRaw)) {
        res.status(400).json({ error: 'Invalid severity level.' });
        return;
      }
      if (categoryRaw && !ALLOWED_CATEGORIES.has(categoryRaw)) {
        res.status(400).json({ error: 'Invalid issue category.' });
        return;
      }
      if (
        !Number.isFinite(affectedCount) ||
        affectedCount < 1 ||
        affectedCount > 5000
      ) {
        res.status(400).json({
          error: 'People affected must be a number between 1 and 5000.',
        });
        return;
      }

      const result = await createStudentReport({
        title,
        description,
        category: categoryRaw || undefined,
        location,
        severity: severityRaw as SeverityLevel,
        affectedCount: Math.round(affectedCount),
        reporterName,
        reporterEmail,
      });

      res.status(201).json(result);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Failed to submit report';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/reports/track/:trackingId', async (req, res) => {
    try {
      const trackingId = req.params.trackingId?.trim() ?? '';
      if (!trackingId || trackingId.length > 32) {
        res.status(400).json({ error: 'Please provide a valid tracking ID.' });
        return;
      }
      const result = await getReportByTrackingId(trackingId);
      if (!result) {
        res.status(404).json({
          error: `No report found matching tracking ID "${trackingId}".`,
        });
        return;
      }
      res.json(result);
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : 'Failed to look up report';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    res.json({ user: req.userRecord });
  });

  app.get('/api/reports/:id/activities', async (req, res) => {
    try {
      const reportId = Number(req.params.id);
      if (!Number.isInteger(reportId) || reportId <= 0) {
        res.status(400).json({ error: 'Invalid report ID.' });
        return;
      }
      const activities = await getActivitiesForReport(reportId);
      res.json({ activities });
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : 'Failed to load activity history';
      res.status(500).json({ error: message });
    }
  });

  app.patch(
    '/api/reports/:id',
    requireAuth,
    requireStaffRole,
    async (req: AuthRequest, res) => {
      try {
        const reportId = Number(req.params.id);
        if (!Number.isInteger(reportId) || reportId <= 0) {
          res.status(400).json({ error: 'Invalid report ID.' });
          return;
        }

        const status =
          typeof req.body?.status === 'string' ? req.body.status : '';
        const note =
          typeof req.body?.note === 'string' ? req.body.note.trim() : '';
        const assignedDepartment =
          typeof req.body?.assignedDepartment === 'string'
            ? req.body.assignedDepartment.trim()
            : req.body?.assignedDepartment === null
              ? null
              : undefined;
        const assignedCoordinatorId =
          typeof req.body?.assignedCoordinatorId === 'number' &&
          Number.isInteger(req.body.assignedCoordinatorId)
            ? req.body.assignedCoordinatorId
            : req.body?.assignedCoordinatorId === null
              ? null
              : undefined;

        if (!ALLOWED_STATUSES.has(status)) {
          res.status(400).json({ error: 'Invalid status value.' });
          return;
        }
        if (note.length < 3 || note.length > 1000) {
          res.status(400).json({
            error:
              'Please add an administrative activity note (3–1000 characters).',
          });
          return;
        }

        const updated = await updateReportAsStaff({
          reportId,
          status,
          assignedDepartment,
          assignedCoordinatorId,
          note,
          actorName: req.userRecord!.displayName,
          actorRole: req.userRecord!.role,
        });

        if (!updated) {
          res.status(404).json({ error: 'Report not found.' });
          return;
        }

        res.json({ report: updated });
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : 'Failed to update report';
        res.status(500).json({ error: message });
      }
    },
  );

  app.post(
    '/api/coordinator-tasks',
    requireAuth,
    requireStaffRole,
    async (req: AuthRequest, res) => {
      try {
        const coordinatorId = Number(req.body?.coordinatorId);
        const projectName =
          typeof req.body?.projectName === 'string'
            ? req.body.projectName.trim()
            : '';
        const taskTitle =
          typeof req.body?.taskTitle === 'string'
            ? req.body.taskTitle.trim()
            : '';
        const category =
          typeof req.body?.category === 'string'
            ? req.body.category.trim()
            : 'Campus Operations';
        const dueDate =
          typeof req.body?.dueDate === 'string'
            ? req.body.dueDate.trim()
            : undefined;
        const relatedReportId =
          typeof req.body?.relatedReportId === 'number' &&
          Number.isInteger(req.body.relatedReportId)
            ? req.body.relatedReportId
            : null;

        if (!Number.isInteger(coordinatorId) || coordinatorId <= 0) {
          res.status(400).json({ error: 'Please select a valid coordinator.' });
          return;
        }
        if (projectName.length < 3 || projectName.length > 120) {
          res.status(400).json({
            error: 'Project name must be between 3 and 120 characters.',
          });
          return;
        }
        if (taskTitle.length < 4 || taskTitle.length > 200) {
          res.status(400).json({
            error: 'Task title must be between 4 and 200 characters.',
          });
          return;
        }

        const task = await createCoordinatorTask({
          coordinatorId,
          projectName,
          taskTitle,
          category,
          dueDate,
          relatedReportId,
        });

        res.status(201).json({ task });
      } catch (error: unknown) {
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to create coordinator task';
        res.status(500).json({ error: message });
      }
    },
  );

  app.patch(
    '/api/coordinator-tasks/:id',
    requireAuth,
    requireStaffRole,
    async (req: AuthRequest, res) => {
      try {
        const taskId = Number(req.params.id);
        const status =
          typeof req.body?.status === 'string' ? req.body.status : '';
        if (!Number.isInteger(taskId) || taskId <= 0) {
          res.status(400).json({ error: 'Invalid task ID.' });
          return;
        }
        if (!ALLOWED_TASK_STATUSES.has(status)) {
          res.status(400).json({ error: 'Invalid task status.' });
          return;
        }

        const updated = await updateCoordinatorTaskStatus(taskId, status);
        if (!updated) {
          res.status(404).json({ error: 'Coordinator task not found.' });
          return;
        }
        res.json({ task: updated });
      } catch (error: unknown) {
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to update coordinator task';
        res.status(500).json({ error: message });
      }
    },
  );

  app.patch(
    '/api/rulebook/:id',
    requireAuth,
    requireStaffRole,
    async (req: AuthRequest, res) => {
      try {
        const checkId = Number(req.params.id);
        const isCompleted = Boolean(req.body?.isCompleted);
        const evidenceNote =
          typeof req.body?.evidenceNote === 'string'
            ? req.body.evidenceNote.trim()
            : '';

        if (!Number.isInteger(checkId) || checkId <= 0) {
          res.status(400).json({ error: 'Invalid rulebook check ID.' });
          return;
        }
        if (evidenceNote.length < 3 || evidenceNote.length > 500) {
          res.status(400).json({
            error: 'Evidence note must be between 3 and 500 characters.',
          });
          return;
        }

        const updated = await updateRulebookCheck({
          checkId,
          isCompleted,
          evidenceNote,
          updatedBy: req.userRecord!.displayName,
        });

        if (!updated) {
          res.status(404).json({ error: 'Rulebook check not found.' });
          return;
        }
        res.json({ check: updated });
      } catch (error: unknown) {
        const message =
          error instanceof Error
            ? error.message
            : 'Failed to update rulebook check';
        res.status(500).json({ error: message });
      }
    },
  );

  app.get(
    '/api/admin/users',
    requireAuth,
    requireStaffRole,
    async (_req: AuthRequest, res) => {
      try {
        const allUsers = await listUsers();
        res.json({ users: allUsers });
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : 'Failed to load users';
        res.status(500).json({ error: message });
      }
    },
  );

  app.patch(
    '/api/admin/users/:id/role',
    requireAuth,
    async (req: AuthRequest, res) => {
      try {
        if (req.userRecord?.role !== 'admin') {
          res.status(403).json({
            error: 'Only primary Administrators can reassign user roles.',
          });
          return;
        }
        const userId = Number(req.params.id);
        const role = typeof req.body?.role === 'string' ? req.body.role : '';
        if (!Number.isInteger(userId) || userId <= 0) {
          res.status(400).json({ error: 'Invalid user ID.' });
          return;
        }
        if (!ALLOWED_USER_ROLES.has(role)) {
          res.status(400).json({ error: 'Invalid role selected.' });
          return;
        }
        const updated = await updateUserRole(userId, role);
        if (!updated) {
          res.status(404).json({ error: 'User not found.' });
          return;
        }
        res.json({ user: updated });
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : 'Failed to update role';
        res.status(500).json({ error: message });
      }
    },
  );

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`CampusPulse server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CampusPulse server:', err);
  process.exit(1);
});
