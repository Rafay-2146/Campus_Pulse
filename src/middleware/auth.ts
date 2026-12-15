import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebase-admin.ts';
import { getOrCreateUser } from '../db/queries.ts';

export interface AuthUserRecord {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: string;
  department: string | null;
}

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  userRecord?: AuthUserRecord;
}

const ELEVATED_ROLES = new Set([
  'admin',
  'student_coordinator',
  'deputy_coordinator',
  'department_coordinator',
]);

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing authentication token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty authentication token' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.user = decoded;
    req.userRecord = await getOrCreateUser(
      decoded.uid,
      decoded.email ?? '',
      typeof decoded.name === 'string' && decoded.name.trim()
        ? decoded.name.trim()
        : decoded.email?.split('@')[0] ?? 'Campus User',
    );
    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid or expired token' });
  }
};

export const requireStaffRole = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void => {
  if (!req.userRecord || !ELEVATED_ROLES.has(req.userRecord.role)) {
    res.status(403).json({
      error:
        'Forbidden: Administrator or Coordinator permissions are required for this action.',
    });
    return;
  }
  next();
};
