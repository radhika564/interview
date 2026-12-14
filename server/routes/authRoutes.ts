import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { db, sanitizeUser } from '../db/store.ts';
import { type AuthenticatedRequest, requireAuth, signToken } from '../middleware/auth.ts';
import type { JobRole } from '../types.ts';
import { validateEmail, validatePassword } from '../utils/scoring.ts';

const VALID_ROLES: JobRole[] = [
  'Python Developer',
  'Java Developer',
  'Data Analyst',
  'Web Developer',
  'Full Stack Developer',
  'Software Engineer',
  'Other',
];

export const authRouter = Router();

authRouter.post('/auth/register', async (req, res) => {
  try {
    const { name, email, password, college, graduationYear, targetRole, customRole } = req.body ?? {};
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
      return;
    }
    if (!email || typeof email !== 'string' || !validateEmail(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    const pwCheck = validatePassword(password);
    if (!pwCheck.valid) {
      res.status(400).json({ error: pwCheck.message });
      return;
    }

    const existing = await db.findUserByEmail(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const chosenRole: JobRole = VALID_ROLES.includes(targetRole) ? targetRole : 'Full Stack Developer';
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await db.createUser({
      id: `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      passwordHash,
      college: typeof college === 'string' ? college.trim() : undefined,
      graduationYear: typeof graduationYear === 'string' ? graduationYear.trim() : undefined,
      targetRole: chosenRole,
      customRole: chosenRole === 'Other' && typeof customRole === 'string' ? customRole.trim() : undefined,
      createdAt: new Date().toISOString(),
    });

    await db.addNotification({
      id: `notif_${Date.now()}`,
      userId: user.id,
      title: 'Welcome to InterviewPro',
      message: `Your placement workspace is calibrated for ${chosenRole === 'Other' && user.customRole ? user.customRole : chosenRole}. Upload your resume or start an aptitude sprint to begin.`,
      module: 'system',
      read: false,
      createdAt: new Date().toISOString(),
    });

    const token = signToken(user.id);
    res.cookie('interviewpro_token', token, { httpOnly: true, sameSite: 'lax', maxAge: 7 * 86400 * 1000 });
    res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Registration failed.' });
  }
});

authRouter.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = await db.findUserByEmail(String(email));
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const valid = await bcrypt.compare(String(password), user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signToken(user.id);
    res.cookie('interviewpro_token', token, { httpOnly: true, sameSite: 'lax', maxAge: 7 * 86400 * 1000 });
    res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Sign-in failed.' });
  }
});

authRouter.post('/auth/logout', (_req, res) => {
  res.clearCookie('interviewpro_token');
  res.json({ ok: true });
});

authRouter.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

authRouter.put('/user/role', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const { targetRole, customRole } = req.body ?? {};
    if (!VALID_ROLES.includes(targetRole)) {
      res.status(400).json({ error: 'Invalid job role selection.' });
      return;
    }
    if (targetRole === 'Other' && (!customRole || !String(customRole).trim())) {
      res.status(400).json({ error: 'Please specify your custom job role title.' });
      return;
    }

    const updated = await db.updateUserRole(
      req.user!.id,
      targetRole,
      targetRole === 'Other' ? String(customRole).trim() : undefined,
    );
    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to update job role.' });
  }
});

authRouter.get('/user/notifications', requireAuth, async (req: AuthenticatedRequest, res) => {
  const notifications = await db.getNotifications(req.user!.id);
  res.json({ notifications });
});

authRouter.post('/user/notifications/read', requireAuth, async (req: AuthenticatedRequest, res) => {
  await db.markNotificationsRead(req.user!.id);
  res.json({ ok: true });
});
