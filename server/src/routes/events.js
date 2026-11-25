import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { prisma } from '../prisma.js';
import { generateTicketCode } from '../utils/ticketCode.js';
import { generateQRDataURL } from '../services/qrService.js';
import { sendRegistrationEmail } from '../services/emailService.js';

const router = Router();

// Rate limiter for ticket lookup: max 5 requests per minute per IP
const ticketLookupLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  message: { error: 'Too many ticket lookup requests, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false
});

const registrationSchema = z.object({
  fullName: z.string({ required_error: 'Full name is required' }).trim().min(2, 'Full name must be at least 2 characters'),
  email: z.string({ required_error: 'Email is required' }).trim().toLowerCase().email('Invalid email address'),
  mobile: z.string({ required_error: 'Mobile number is required' })
    .trim()
    .regex(/^09\d{9}$/, 'Mobile number must be in Philippine format (09XXXXXXXXX)')
});

/**
 * GET /api/events/tickets/:code
 * Public ticket verification and details endpoint with rate limiting.
 * Requires email as query parameter.
 * (Defined before /:id to prevent route shadowing)
 */
router.get('/tickets/:code', ticketLookupLimiter, async (req, res, next) => {
  try {
    const { email } = req.query;
    if (!email || typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({ error: 'Email query parameter is required' });
    }

    const registration = await prisma.registration.findFirst({
      where: {
        ticketCode: req.params.code,
        email: email.trim().toLowerCase()
      },
      include: {
        event: {
          select: {
            id: true,
            title: true,
            description: true,
            venue: true,
            startsAt: true,
            endsAt: true,
            status: true
          }
        }
      }
    });

    if (!registration) {
      return res.status(404).json({ error: 'Ticket not found' });
    }

    const qrDataURL = await generateQRDataURL(registration.ticketCode);

    return res.json({
      registration: {
        id: registration.id,
        ticketCode: registration.ticketCode,
        fullName: registration.fullName,
        email: registration.email,
        mobile: registration.mobile,
        status: registration.status,
        waitlistPosition: registration.waitlistPosition,
        registeredAt: registration.registeredAt,
        checkedInAt: registration.checkedInAt
      },
      event: registration.event,
      qrDataURL
    });
  } catch (error) {
    next(error);
  }
});

// Lightweight 10-second in-memory cache for public events list
let publicEventsCache = { data: null, expiresAt: 0 };
export function invalidatePublicEventsCache() {
  publicEventsCache = { data: null, expiresAt: 0 };
}

/**
 * GET /api/events
 * List public published upcoming events where endsAt > now.
 * Computes spotsLeft = capacity - confirmedCount using a single groupBy query.
 * Sorted by startsAt ascending.
 */
router.get('/', async (req, res, next) => {
  try {
    const now = Date.now();
    if (publicEventsCache.data && now < publicEventsCache.expiresAt) {
      res.set('Cache-Control', 'public, max-age=10, stale-while-revalidate=20');
      return res.json({ events: publicEventsCache.data });
    }

    const currentDate = new Date();
    const [events, confirmedCounts] = await Promise.all([
      prisma.event.findMany({
        where: {
          status: 'published',
          endsAt: { gt: currentDate }
        },
        include: {
          _count: {
            select: {
              registrations: {
                where: { status: { not: 'cancelled' } }
              }
            }
          }
        },
        orderBy: {
          startsAt: 'asc'
        }
      }),
      prisma.registration.groupBy({
        by: ['eventId'],
        where: { status: 'confirmed' },
        _count: { id: true }
      })
    ]);

    const confirmedMap = new Map(confirmedCounts.map((c) => [c.eventId, c._count.id]));

    const formattedEvents = events.map((event) => {
      const confirmedCount = confirmedMap.get(event.id) || 0;
      return {
        ...event,
        confirmedCount,
        spotsLeft: Math.max(0, event.capacity - confirmedCount)
      };
    });

    publicEventsCache = { data: formattedEvents, expiresAt: now + 10_000 };
    res.set('Cache-Control', 'public, max-age=10, stale-while-revalidate=20');
    return res.json({ events: formattedEvents });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/events/:id
 * Single event detail with capacity and spotsLeft calculation.
 */
router.get('/:id', async (req, res, next) => {
  try {
    const event = await prisma.event.findUnique({
      where: { id: req.params.id },
      include: {
        _count: {
          select: {
            registrations: {
              where: { status: { not: 'cancelled' } }
            }
          }
        },
        registrations: {
          where: { status: 'confirmed' },
          select: { id: true }
        }
      }
    });

    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const confirmedCount = event.registrations.length;
    const { registrations, ...rest } = event;

    return res.json({
      event: {
        ...rest,
        confirmedCount,
        spotsLeft: Math.max(0, event.capacity - confirmedCount)
      }
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/events/:id/register
 * Registers an attendee for an event using a Prisma interactive transaction.
 * Creates confirmed registration if spots are available, or waitlists if at capacity.
 */
router.post('/:id/register', async (req, res, next) => {
  try {
    const { fullName, email, mobile } = registrationSchema.parse(req.body);
    const eventId = req.params.id;

    const result = await prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({
        where: { id: eventId }
      });

      if (!event) {
        const error = new Error('Event not found');
        error.status = 404;
        throw error;
      }

      if (event.status !== 'published') {
        const error = new Error('Event is not open for registration');
        error.status = 400;
        throw error;
      }

      if (new Date(event.endsAt) <= new Date()) {
        const error = new Error('Event has already ended');
        error.status = 400;
        throw error;
      }

      // Check if already registered
      const existing = await tx.registration.findUnique({
        where: {
          eventId_email: {
            eventId,
            email
          }
        }
      });

      if (existing && existing.status !== 'cancelled') {
        const error = new Error(`You are already registered for this event (status: ${existing.status})`);
        error.status = 409;
        throw error;
      }

      // Lock the event row to serialize concurrent registrations and prevent overselling
      await tx.$executeRaw`SELECT id FROM events WHERE id = ${eventId} FOR UPDATE`;

      // Count confirmed registrations
      const confirmedCount = await tx.registration.count({
        where: {
          eventId,
          status: 'confirmed'
        }
      });

      const isFull = confirmedCount >= event.capacity;
      let status = 'confirmed';
      let waitlistPosition = null;

      if (isFull) {
        status = 'waitlisted';
        const waitlistCount = await tx.registration.count({
          where: {
            eventId,
            status: 'waitlisted'
          }
        });
        waitlistPosition = waitlistCount + 1;
      }

      const ticketCode = generateTicketCode();

      let registration;
      if (existing && existing.status === 'cancelled') {
        // Reuse previously cancelled registration slot
        registration = await tx.registration.update({
          where: { id: existing.id },
          data: {
            fullName,
            mobile,
            ticketCode,
            status,
            waitlistPosition,
            registeredAt: new Date(),
            checkedInAt: null,
            checkedInBy: null,
            cancelledAt: null
          }
        });
      } else {
        registration = await tx.registration.create({
          data: {
            eventId,
            fullName,
            email,
            mobile,
            ticketCode,
            status,
            waitlistPosition
          }
        });
      }

      return { registration, event };
    });

    const qrDataURL = await generateQRDataURL(result.registration.ticketCode);
    invalidatePublicEventsCache();

    // Send confirmation email asynchronously (won't block HTTP response if mail server is delayed)
    if (result.registration.status === 'confirmed') {
      sendRegistrationEmail(result.registration, result.event, result.registration.ticketCode, qrDataURL).catch((err) => {
        console.error('[Registration Email Error]', err.message);
      });
    }

    return res.status(201).json({
      message: result.registration.status === 'confirmed'
        ? 'Registration confirmed!'
        : `Event is at capacity. Added to waitlist at position #${result.registration.waitlistPosition}.`,
      registration: {
        id: result.registration.id,
        eventId: result.registration.eventId,
        fullName: result.registration.fullName,
        email: result.registration.email,
        mobile: result.registration.mobile,
        ticketCode: result.registration.ticketCode,
        status: result.registration.status,
        waitlistPosition: result.registration.waitlistPosition,
        registeredAt: result.registration.registeredAt
      },
      event: {
        id: result.event.id,
        title: result.event.title,
        venue: result.event.venue,
        startsAt: result.event.startsAt,
        endsAt: result.event.endsAt
      },
      qrDataURL
    });
  } catch (error) {
    next(error);
  }
});

export default router;
