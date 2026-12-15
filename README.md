# CampusPulse

CampusPulse is a full-stack campus issue-management, coordinator progress tracking, and hackathon rulebook compliance platform backed by PostgreSQL and role-based Firebase Authentication.

## Problem Statement

University campuses often manage electrical hazards, IT/Wi-Fi outages, plumbing leaks, and facility maintenance through fragmented emails or informal messages. Without unique tracking IDs, explainable priority triage, duplicate detection, or coordinator accountability, urgent safety issues get buried and students lack visibility into resolution progress.

## Solution

CampusPulse provides a unified web portal with:

1. **Student Issue Intake & Unique Tracking IDs**: Any student can submit an issue and immediately receive a unique tracking ID (e.g., `CP-2026-1001`) to follow status transitions and administrative activity logs.
2. **Four Explainable Intelligence Features** *(implemented using deterministic rules and token similarity — no trained ML or generative AI)*:
   - **Issue Classification**: Keyword and phrase matching across 7 campus categories with confidence percentage and matched terms.
   - **Priority Scoring (0–100)**: Transparent weighted formula combining severity base (`15–70`), logarithmic affected-people scale (`1–15`), and safety/hazard keywords (`0–15`).
   - **Duplicate Detection**: Weighted Jaccard similarity over normalized issue text (`75%`) and campus location (`25%`) against live PostgreSQL reports.
   - **Administrative Insights**: Category trends, location hotspots, unresolved high-priority queue (`score >= 65`), and average resolution time in hours.
3. **Coordinator Progress Tracking**: Tracks **Student Coordinator**, **Deputy Coordinator**, and **Department Coordinator** workloads by counting distinct projects managed, tasks completed vs. total, and assigned campus issues resolved.
4. **Rulebook Compliance & Judging Alignment**: Built-in checklist mapped to Sections 4.1–4.6, 6, and 7 of the AWS × IEEE HACKDAY Official Rulebook.
5. **Role-Protected Administration Console**: Only authenticated Administrators and Coordinators (verified server-side via Firebase ID tokens and PostgreSQL roles) can update statuses, assign departments/coordinators, add activity notes, or manage coordinator tasks.

## Technology Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide React
- **Backend**: Node.js, Express, `tsx`
- **Database & ORM**: PostgreSQL (Cloud SQL), Drizzle ORM (`drizzle-orm`, `pg`)
- **Authentication**: Firebase Authentication (Google Sign-In + server-side `firebase-admin` ID token verification)
- **Testing**: Node built-in test runner (`node:test` + `node:assert/strict`)

## Architecture

- `src/lib/intelligence.ts` — Pure deterministic functions for classification, priority scoring, duplicate detection, insights, and coordinator progress.
- `src/db/schema.ts` — Relational PostgreSQL schema (`users`, `coordinators`, `reports`, `activity_logs`, `coordinator_projects`, `rulebook_checks`).
- `src/db/queries.ts` — Parameterized Drizzle query layer and initial demonstration seed.
- `src/middleware/auth.ts` — Bearer token verification and role-based access control (`admin`, `student_coordinator`, `deputy_coordinator`, `department_coordinator`, `student`).
- `server.ts` — Express REST API (`/api/bootstrap`, `/api/reports`, `/api/reports/analyze`, `/api/reports/track/:trackingId`, `/api/coordinator-tasks`, `/api/rulebook/:id`, `/api/admin/users`).

## Setup Instructions

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Configure environment variables**:
   Copy `.env.example` and provide PostgreSQL connection environment variables (`SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`) plus `firebase-applet-config.json`.
   Never commit `.env` or secret credentials.
3. **Push database schema**:
   Run `npx drizzle-kit push --config=src/db/drizzle.config.ts --force` or apply `database/schema.sql`.
4. **Run unit tests**:
   ```bash
   npx --yes tsx --test src/lib/intelligence.test.ts
   ```
5. **Start the application**:
   ```bash
   npm run dev
   ```

## Demo Workflow

1. Open **Overview & Insights** to view live campus metrics, unresolved high-priority queue, and coordinator progress.
2. Go to **Report Issue** and click **Fill Demo Hazard Report** (or type a custom report) to observe live rule-based classification, priority score breakdown, and duplicate detection against `CP-2026-1001`.
3. Submit the report, copy the generated `CP-2026-XXXX` Tracking ID, and inspect its timeline in **Track Report**.
4. Open **Coordinators & Rulebook** to filter Student Coordinator, Deputy Coordinator, and Department Coordinator metrics (projects managed, tasks completed, issues resolved) and verify Rulebook compliance.
5. Sign in via **Staff Google Sign-In** to access the **Admin Console**, update report status, assign a coordinator, and log an administrative activity note.

## Team Contributions

Update this section with your team members and exact responsibilities before submitting to GitHub:
- **Student Coordinator Lead**: Issue intake UX, rulebook tracking, and demonstration walkthrough.
- **Deputy Coordinator / Backend Lead**: PostgreSQL relational schema, Express API, and RBAC authentication.
- **Department Coordinator / Intelligence Lead**: Explainable priority scoring, duplicate similarity engine, and automated tests.

## License

Licensed under the [MIT License](./LICENSE).

## Acknowledgements

- [React](https://react.dev/), [Tailwind CSS](https://tailwindcss.com/), [Express](https://expressjs.com/), [Drizzle ORM](https://orm.drizzle.team/), [Lucide Icons](https://lucide.dev/), and [Firebase Auth](https://firebase.google.com/).
