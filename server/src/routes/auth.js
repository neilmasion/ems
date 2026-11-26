import { Router } from 'express';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../prisma.js';
import { authenticateToken } from '../middleware/auth.js';
import { sendPasswordResetEmail } from '../services/emailService.js';

const router = Router();

const loginSchema = z.object({
  username: z.string({ required_error: 'Username is required' }).trim().min(1, 'Username is required'),
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required')
});

/**
 * POST /api/auth/login
 * Authenticates a staff user, returns a JWT token, and sets an httpOnly cookie.
 */
router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = loginSchema.parse(req.body);

    const identifier = username.trim();
    const user = await prisma.staffUser.findFirst({
      where: {
        OR: [
          { username: identifier },
          { email: identifier.toLowerCase() }
        ]
      }
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new Error('JWT_SECRET is not configured on the server');
    }

    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        role: user.role
      },
      secret,
      { expiresIn: '24h' }
    );

    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    });

    return res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        role: user.role
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/auth/logout
 * Clears the authentication token cookie.
 */
router.post('/logout', (req, res) => {
  res.clearCookie('token', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax'
  });

  return res.json({ message: 'Logged out successfully' });
});

/**
 * GET /api/auth/me
 * Returns current authenticated staff profile.
 */
router.get('/me', authenticateToken, async (req, res, next) => {
  try {
    const user = await prisma.staffUser.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        name: true,
        username: true,
        role: true,
        createdAt: true
      }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    return res.json({ user });
  } catch (error) {
    next(error);
  }
});

const acceptInviteSchema = z.object({
  token: z.string({ required_error: 'Invite token is required' }).trim().min(1),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').optional(),
  username: z.string({ required_error: 'Username is required' })
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .regex(/^[a-zA-Z0-9_.-]+$/, 'Username can only contain letters, numbers, dots, underscores, or hyphens'),
  password: z.string({ required_error: 'Password is required' }).min(8, 'Password must be at least 8 characters')
});

/**
 * GET /api/auth/invites/:token
 * Public endpoint to validate an invite token before rendering the signup form.
 */
router.get('/invites/:token', async (req, res, next) => {
  try {
    const invite = await prisma.staffInvite.findUnique({
      where: { token: req.params.token },
      include: {
        inviter: {
          select: { name: true, username: true }
        }
      }
    });

    if (!invite) {
      return res.status(404).json({ error: 'Invitation not found or invalid.' });
    }
    if (invite.acceptedAt) {
      return res.status(410).json({ error: 'This invitation has already been used.' });
    }
    if (new Date(invite.expiresAt) <= new Date()) {
      return res.status(410).json({ error: 'This invitation has expired. Please ask an organizer for a new one.' });
    }

    return res.json({
      invite: {
        email: invite.email,
        role: invite.role,
        expiresAt: invite.expiresAt,
        inviterName: invite.inviter?.name || invite.inviter?.username || 'Organizer'
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/auth/accept-invite
 * Creates a new StaffUser account from a valid, unexpired StaffInvite token.
 */
router.post('/accept-invite', async (req, res, next) => {
  try {
    const { token, name, username, password } = acceptInviteSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(password, 12);

    const createdUser = await prisma.$transaction(async (tx) => {
      const invite = await tx.staffInvite.findUnique({
        where: { token }
      });

      if (!invite) {
        const err = new Error('Invitation not found or invalid.');
        err.status = 404;
        throw err;
      }
      if (invite.acceptedAt) {
        const err = new Error('This invitation has already been used.');
        err.status = 410;
        throw err;
      }
      if (new Date(invite.expiresAt) <= new Date()) {
        const err = new Error('This invitation has expired.');
        err.status = 410;
        throw err;
      }

      const existingEmail = await tx.staffUser.findUnique({
        where: { email: invite.email }
      });
      if (existingEmail) {
        const err = new Error('An account with this email already exists.');
        err.status = 409;
        throw err;
      }

      const existingUsername = await tx.staffUser.findUnique({
        where: { username }
      });
      if (existingUsername) {
        const err = new Error('Username is already taken. Please choose another.');
        err.status = 409;
        throw err;
      }

      const user = await tx.staffUser.create({
        data: {
          name: name || username,
          username,
          email: invite.email,
          passwordHash,
          role: invite.role
        },
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          role: true,
          createdAt: true
        }
      });

      await tx.staffInvite.update({
        where: { id: invite.id },
        data: { acceptedAt: new Date() }
      });

      return user;
    });

    return res.status(201).json({
      message: 'Staff account created successfully! You can now sign in.',
      user: createdUser
    });
  } catch (error) {
    next(error);
  }
});

const forgotPasswordSchema = z.object({
  email: z.string({ required_error: 'Email is required' }).trim().toLowerCase().email('Please enter a valid email address')
});

const resetPasswordSchema = z.object({
  token: z.string({ required_error: 'Reset token is required' }).trim().min(1),
  password: z.string({ required_error: 'Password is required' }).min(8, 'Password must be at least 8 characters')
});

/**
 * POST /api/auth/forgot-password
 * Sends a single-use password reset link if a staff account with the given email exists.
 */
router.post('/forgot-password', async (req, res, next) => {
  try {
    const { email } = forgotPasswordSchema.parse(req.body);
    const genericMessage = 'If an account with that email exists, a password reset link has been sent.';

    const user = await prisma.staffUser.findUnique({
      where: { email }
    });

    if (!user) {
      return res.json({ message: genericMessage });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const resetTokenExpiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    await prisma.staffUser.update({
      where: { id: user.id },
      data: { resetToken, resetTokenExpiresAt }
    });

    const clientOrigin = process.env.CLIENT_URL || req.headers.origin || 'http://localhost:5173';
    const resetUrl = `${clientOrigin.replace(/\/$/, '')}/staff/reset-password?token=${resetToken}`;

    await sendPasswordResetEmail({
      email: user.email,
      name: user.name || user.username,
      resetUrl,
      expiresAt: resetTokenExpiresAt
    });

    return res.json({ message: genericMessage });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/auth/reset-password
 * Resets a staff user's password using a valid, unexpired reset token.
 */
router.post('/reset-password', async (req, res, next) => {
  try {
    const { token, password } = resetPasswordSchema.parse(req.body);

    const user = await prisma.staffUser.findUnique({
      where: { resetToken: token }
    });

    if (!user || !user.resetTokenExpiresAt || new Date(user.resetTokenExpiresAt) <= new Date()) {
      return res.status(400).json({ error: 'This reset link is invalid or has expired.' });
    }

    const isSamePassword = await bcrypt.compare(password, user.passwordHash);
    if (isSamePassword) {
      return res.status(400).json({ error: 'New password must be different from your current password.' });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await prisma.staffUser.update({
      where: { id: user.id },
      data: {
        passwordHash,
        resetToken: null,
        resetTokenExpiresAt: null
      }
    });

    return res.json({ message: 'Password updated! You can now sign in with your new password.' });
  } catch (error) {
    next(error);
  }
});

export default router;
