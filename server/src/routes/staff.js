import { Router } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import ExcelJS from 'exceljs';
import { prisma } from '../prisma.js';
import { authenticateToken, authorizeRole } from '../middleware/auth.js';
import { sendPromotionEmail, sendStaffInviteEmail } from '../services/emailService.js';
import { invalidatePublicEventsCache } from './events.js';
import { autoCloseEndedEvents } from '../utils/autoCloseEvents.js';

const router = Router();

// ALL staff routes require authentication
router.use(authenticateToken);

// Rate limiter for check-in endpoint to prevent automated code guessing
const checkInLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 40,
  message: { error: 'Too many check-in attempts. Please wait a moment and try again.' },
  standardHeaders: true,
  legacyHeaders: false
});

/**
 * CSV Field escaping helper.
 */
function escapeCSV(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Re-indexes waitlist positions for an event to maintain sequential positions 1..N.
 */
async function reindexWaitlist(tx, eventId) {
  const waitlisted = await tx.registration.findMany({
    where: {
      eventId,
      status: 'waitlisted'
    },
    orderBy: [
      { waitlistPosition: 'asc' },
      { registeredAt: 'asc' }
    ]
  });

  for (let i = 0; i < waitlisted.length; i++) {
    const expectedPosition = i + 1;
    if (waitlisted[i].waitlistPosition !== expectedPosition) {
      await tx.registration.update({
        where: { id: waitlisted[i].id },
        data: { waitlistPosition: expectedPosition }
      });
    }
  }
}

// Validation schemas
const createEventSchema = z.object({
  title: z.string({ required_error: 'Title is required' }).trim().min(1, 'Title is required'),
  description: z.string().optional().nullable(),
  imageUrl: z.string().trim().optional().nullable(),
  venue: z.string({ required_error: 'Venue is required' }).trim().min(1, 'Venue is required'),
  startsAt: z.string({ required_error: 'startsAt is required' }).datetime({ offset: true }),
  endsAt: z.string({ required_error: 'endsAt is required' }).datetime({ offset: true }),
  capacity: z.number({ required_error: 'Capacity is required' }).int().positive('Capacity must be greater than 0'),
  status: z.enum(['draft', 'published', 'closed', 'cancelled']).optional().default('draft')
}).refine((data) => new Date(data.startsAt) < new Date(data.endsAt), {
  message: 'startsAt must be before endsAt',
  path: ['endsAt']
});

const updateEventSchema = z.object({
  title: z.string().trim().min(1).optional(),
  description: z.string().optional().nullable(),
  imageUrl: z.string().trim().optional().nullable(),
  venue: z.string().trim().min(1).optional(),
  startsAt: z.string().datetime({ offset: true }).optional(),
  endsAt: z.string().datetime({ offset: true }).optional(),
  capacity: z.number().int().positive().optional(),
  status: z.enum(['draft', 'published', 'closed', 'cancelled']).optional()
}).refine((data) => {
  if (data.startsAt && data.endsAt) {
    return new Date(data.startsAt) < new Date(data.endsAt);
  }
  return true;
}, {
  message: 'startsAt must be before endsAt',
  path: ['endsAt']
});

const statusSchema = z.object({
  status: z.enum(['draft', 'published', 'closed', 'cancelled'], {
    required_error: 'Valid status is required'
  })
});

const checkInSchema = z.object({
  ticketCode: z.string({ required_error: 'ticketCode is required' }).trim().min(1, 'ticketCode is required')
});

const undoCheckInSchema = z.object({
  registrationId: z.string({ required_error: 'registrationId is required' }).uuid('Invalid registration ID')
});

/**
 * GET /api/staff/events
 * List ALL events (including draft) for staff, including registration counts.
 */
router.get('/events', async (req, res, next) => {
  try {
    const closedCount = await autoCloseEndedEvents();
    if (closedCount > 0) invalidatePublicEventsCache();
    const events = await prisma.event.findMany({
      orderBy: { startsAt: 'desc' },
      include: {
        registrations: {
          select: {
            id: true,
            status: true,
            checkedInAt: true
          }
        }
      }
    });

    const formattedEvents = events.map((event) => {
      const total = event.registrations.length;
      const confirmed = event.registrations.filter((r) => r.status === 'confirmed').length;
      const waitlisted = event.registrations.filter((r) => r.status === 'waitlisted').length;
      const cancelled = event.registrations.filter((r) => r.status === 'cancelled').length;
      const checkedIn = event.registrations.filter((r) => r.checkedInAt !== null).length;
      const hasStarted = new Date() >= new Date(event.startsAt);
      const noShows = hasStarted ? Math.max(0, confirmed - checkedIn) : null;
      const { registrations, ...rest } = event;

      return {
        ...rest,
        counts: {
          total,
          confirmed,
          waitlisted,
          cancelled,
          checkedIn,
          hasStarted,
          noShows,
          spotsLeft: Math.max(0, event.capacity - confirmed)
        }
      };
    });

    return res.json({ events: formattedEvents });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/staff/events/:id
 * Fetch a single event for staff (including draft events).
 */
router.get('/events/:id', async (req, res, next) => {
  try {
    const closedCount = await autoCloseEndedEvents();
    if (closedCount > 0) invalidatePublicEventsCache();
    const event = await prisma.event.findUnique({
      where: { id: req.params.id },
      include: {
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
 * POST /api/staff/events
 * Organizer only: Creates a new event.
 */
router.post('/events', authorizeRole('organizer'), async (req, res, next) => {
  try {
    const validated = createEventSchema.parse(req.body);

    const event = await prisma.event.create({
      data: {
        title: validated.title,
        description: validated.description,
        imageUrl: validated.imageUrl || null,
        venue: validated.venue,
        startsAt: new Date(validated.startsAt),
        endsAt: new Date(validated.endsAt),
        capacity: validated.capacity,
        status: validated.status || 'draft'
      }
    });

    await prisma.auditLog.create({
      data: {
        staffUserId: req.user.id,
        action: 'create_event',
        targetId: event.id,
        details: {
          title: event.title,
          venue: event.venue,
          capacity: event.capacity,
          status: event.status
        }
      }
    });

    invalidatePublicEventsCache();

    return res.status(201).json({
      message: 'Event created successfully',
      event
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/staff/events/:id
 * Organizer only: Edits an existing event.
 * Validates: can't lower capacity below confirmed count, can't edit cancelled events.
 */
router.put('/events/:id', authorizeRole('organizer'), async (req, res, next) => {
  try {
    const eventId = req.params.id;
    const validated = updateEventSchema.parse(req.body);

    const existingEvent = await prisma.event.findUnique({
      where: { id: eventId }
    });

    if (!existingEvent) {
      return res.status(404).json({ error: 'Event not found' });
    }

    if (existingEvent.status === 'cancelled') {
      return res.status(400).json({ error: 'Cannot edit a cancelled event' });
    }

    // Check capacity against confirmed registrations
    if (validated.capacity !== undefined) {
      const confirmedCount = await prisma.registration.count({
        where: {
          eventId,
          status: 'confirmed'
        }
      });

      if (validated.capacity < confirmedCount) {
        return res.status(400).json({
          error: `Capacity (${validated.capacity}) cannot be lower than current confirmed registrations (${confirmedCount})`
        });
      }
    }

    // Check dates if only one is updated
    const finalStartsAt = validated.startsAt ? new Date(validated.startsAt) : existingEvent.startsAt;
    const finalEndsAt = validated.endsAt ? new Date(validated.endsAt) : existingEvent.endsAt;
    if (finalStartsAt >= finalEndsAt) {
      return res.status(400).json({ error: 'startsAt must be before endsAt' });
    }

    const updatedEvent = await prisma.event.update({
      where: { id: eventId },
      data: {
        ...(validated.title && { title: validated.title }),
        ...(validated.description !== undefined && { description: validated.description }),
        ...(validated.imageUrl !== undefined && { imageUrl: validated.imageUrl || null }),
        ...(validated.venue && { venue: validated.venue }),
        ...(validated.startsAt && { startsAt: new Date(validated.startsAt) }),
        ...(validated.endsAt && { endsAt: new Date(validated.endsAt) }),
        ...(validated.capacity !== undefined && { capacity: validated.capacity }),
        ...(validated.status && { status: validated.status })
      }
    });

    await prisma.auditLog.create({
      data: {
        staffUserId: req.user.id,
        action: 'edit_event',
        targetId: updatedEvent.id,
        details: validated
      }
    });

    invalidatePublicEventsCache();

    return res.json({
      message: 'Event updated successfully',
      event: updatedEvent
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/staff/events/:id/status
 * Organizer only: Changes event status (draft, published, closed, cancelled).
 */
router.patch('/events/:id/status', authorizeRole('organizer'), async (req, res, next) => {
  try {
    const eventId = req.params.id;
    const { status: newStatus } = statusSchema.parse(req.body);

    const event = await prisma.event.findUnique({
      where: { id: eventId }
    });

    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    if (event.status === 'cancelled') {
      return res.status(400).json({ error: 'Cannot change status of a cancelled event' });
    }

    // Determine audit action
    let action = 'edit_event';
    if (newStatus === 'cancelled') action = 'close_event';
    else if (newStatus === 'closed') action = 'close_event';

    const updatedEvent = await prisma.event.update({
      where: { id: eventId },
      data: { status: newStatus }
    });

    await prisma.auditLog.create({
      data: {
        staffUserId: req.user.id,
        action,
        targetId: eventId,
        details: {
          previousStatus: event.status,
          newStatus
        }
      }
    });

    invalidatePublicEventsCache();

    return res.json({
      message: `Event status updated to ${newStatus}`,
      event: updatedEvent
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/staff/events/:id/registrations
 * Lists registrations for an event with search filtering and summary statistics.
 */
router.get('/events/:id/registrations', async (req, res, next) => {
  try {
    const eventId = req.params.id;
    const { search } = req.query;

    const event = await prisma.event.findUnique({
      where: { id: eventId }
    });

    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const whereClause = {
      eventId
    };

    if (search && typeof search === 'string' && search.trim()) {
      const term = search.trim();
      whereClause.OR = [
        { fullName: { contains: term, mode: 'insensitive' } },
        { ticketCode: { contains: term, mode: 'insensitive' } },
        { email: { contains: term, mode: 'insensitive' } },
        { mobile: { contains: term, mode: 'insensitive' } }
      ];
    }

    const registrations = await prisma.registration.findMany({
      where: whereClause,
      include: {
        checkedInByUser: {
          select: {
            id: true,
            name: true,
            username: true
          }
        }
      },
      orderBy: [
        { status: 'asc' },
        { waitlistPosition: 'asc' },
        { registeredAt: 'desc' }
      ]
    });

    // Summary counts for the entire event regardless of current search filter
    const allRegistrations = await prisma.registration.findMany({
      where: { eventId },
      select: { status: true, checkedInAt: true }
    });

    const summary = {
      total: allRegistrations.length,
      confirmed: allRegistrations.filter((r) => r.status === 'confirmed').length,
      waitlisted: allRegistrations.filter((r) => r.status === 'waitlisted').length,
      cancelled: allRegistrations.filter((r) => r.status === 'cancelled').length,
      checkedIn: allRegistrations.filter((r) => r.checkedInAt !== null).length,
      spotsLeft: Math.max(0, event.capacity - allRegistrations.filter((r) => r.status === 'confirmed').length)
    };

    return res.json({
      registrations,
      summary
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/staff/events/:id/registrations/csv
 * Exports event registrations as CSV with UTF-8 BOM for Microsoft Excel compatibility.
 */
router.get('/events/:id/registrations/csv', async (req, res, next) => {
  try {
    const eventId = req.params.id;

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: {
        registrations: {
          include: {
            checkedInByUser: {
              select: { name: true }
            }
          },
          orderBy: { registeredAt: 'asc' }
        }
      }
    });

    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const headers = [
      'Ticket Code',
      'Full Name',
      'Email',
      'Mobile',
      'Status',
      'Waitlist Position',
      'Registered At',
      'Checked In At',
      'Checked In By'
    ];

    const formatManilaCsv = (dateVal) =>
      dateVal
        ? new Date(dateVal).toLocaleString('en-US', {
            timeZone: 'Asia/Manila',
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
          })
        : '';

    const rows = event.registrations.map((r) => [
      escapeCSV(r.ticketCode),
      escapeCSV(r.fullName),
      escapeCSV(r.email),
      escapeCSV(r.mobile ? `="${r.mobile}"` : ''),
      escapeCSV(r.status),
      escapeCSV(r.waitlistPosition || ''),
      escapeCSV(formatManilaCsv(r.registeredAt)),
      escapeCSV(formatManilaCsv(r.checkedInAt)),
      escapeCSV(r.checkedInByUser?.name || '')
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');

    const filename = `registrations-${event.title.replace(/[^a-zA-Z0-9-_]/g, '_')}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    // \uFEFF is UTF-8 Byte Order Mark for Excel
    return res.send('\uFEFF' + csvContent);
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/staff/events/:id/registrations/xlsx
 * Exports event registrations as an Excel (.xlsx) workbook with auto-expanded column widths.
 */
router.get('/events/:id/registrations/xlsx', async (req, res, next) => {
  try {
    const eventId = req.params.id;

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: {
        registrations: {
          include: {
            checkedInByUser: {
              select: { name: true }
            }
          },
          orderBy: { registeredAt: 'asc' }
        }
      }
    });

    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }

    const formatManilaExcel = (dateVal) =>
      dateVal
        ? new Date(dateVal).toLocaleString('en-US', {
            timeZone: 'Asia/Manila',
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
          })
        : '';

    const headers = [
      'Ticket Code',
      'Full Name',
      'Email',
      'Mobile',
      'Status',
      'Waitlist Position',
      'Registered At',
      'Checked In At',
      'Checked In By'
    ];

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Attendees');

    const headerRow = sheet.addRow(headers);
    headerRow.font = { bold: true };

    const dataRows = event.registrations.map((r) => [
      r.ticketCode,
      r.fullName,
      r.email,
      r.mobile || '',
      r.status,
      r.waitlistPosition || '',
      formatManilaExcel(r.registeredAt),
      formatManilaExcel(r.checkedInAt),
      r.checkedInByUser?.name || ''
    ]);

    dataRows.forEach((row) => {
      const added = sheet.addRow(row);
      // Keep mobile number as text so Excel preserves the leading 0
      added.getCell(4).numFmt = '@';
    });

    // Auto-expand each column width to fit header + longest value
    headers.forEach((header, colIdx) => {
      const maxLen = dataRows.reduce((max, row) => {
        const len = String(row[colIdx] ?? '').length;
        return len > max ? len : max;
      }, header.length);
      sheet.getColumn(colIdx + 1).width = Math.max(maxLen + 4, 12);
    });

    const filename = `registrations-${event.title.replace(/[^a-zA-Z0-9-_]/g, '_')}.xlsx`;
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    await workbook.xlsx.write(res);
    return res.end();
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/staff/events/:id/checkin
 * Checks in an attendee by ticketCode.
 * Enforces event-day check-in in Asia/Manila timezone.
 * Returns one of:
 *  - checked_in (green)
 *  - already_checked_in (yellow with time)
 *  - on_waitlist (red)
 *  - cancelled (red)
 *  - invalid_ticket / wrong_event / not_event_day (red)
 * Uses Prisma transaction with race condition safety (UPDATE WHERE checked_in_at IS NULL).
 */
router.post('/events/:id/checkin', checkInLimiter, async (req, res, next) => {
  try {
    const eventId = req.params.id;
    const { ticketCode } = checkInSchema.parse(req.body);

    const toManilaDateKey = (dateVal) =>
      new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Manila',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).format(new Date(dateVal));

    const formatManilaDateLabel = (dateVal) =>
      new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Manila',
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      }).format(new Date(dateVal));

    const checkInResult = await prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({
        where: { id: eventId },
        select: { id: true, title: true, startsAt: true, endsAt: true }
      });

      if (!event) {
        return {
          result: 'invalid_ticket',
          color: 'red',
          message: 'Event not found'
        };
      }

      const todayManila = toManilaDateKey(new Date());
      const startManila = toManilaDateKey(event.startsAt);
      const endManila = toManilaDateKey(event.endsAt);

      if (todayManila < startManila || todayManila > endManila) {
        const dayLabel =
          startManila === endManila
            ? formatManilaDateLabel(event.startsAt)
            : `${formatManilaDateLabel(event.startsAt)} – ${formatManilaDateLabel(event.endsAt)}`;
        return {
          result: 'not_event_day',
          color: 'red',
          error: `Check-in is only available on the event day (${dayLabel}).`,
          message: `Check-in is only available on the event day (${dayLabel}).`
        };
      }

      // Find registration for this specific event
      const reg = await tx.registration.findFirst({
        where: {
          eventId,
          ticketCode: { equals: ticketCode.trim(), mode: 'insensitive' }
        },
        include: {
          checkedInByUser: {
            select: { id: true, name: true, username: true }
          }
        }
      });

      // Result 1: invalid_ticket / wrong_event (red)
      if (!reg) {
        const otherEventReg = await tx.registration.findFirst({
          where: {
            ticketCode: { equals: ticketCode.trim(), mode: 'insensitive' }
          },
          include: {
            event: {
              select: { id: true, title: true }
            }
          }
        });

        if (otherEventReg) {
          return {
            result: 'wrong_event',
            color: 'red',
            message: `This ticket belongs to "${otherEventReg.event.title}", not the currently selected event.`,
            ticketEventId: otherEventReg.event.id,
            ticketEventTitle: otherEventReg.event.title
          };
        }

        return {
          result: 'invalid_ticket',
          color: 'red',
          message: 'Ticket not found for this event'
        };
      }

      // Check if cancelled
      if (reg.status === 'cancelled') {
        return {
          result: 'cancelled',
          color: 'red',
          message: 'Registration was cancelled',
          registration: reg
        };
      }

      // Result 2: on_waitlist (red)
      if (reg.status === 'waitlisted') {
        return {
          result: 'on_waitlist',
          color: 'red',
          message: `Attendee is on waitlist (Position #${reg.waitlistPosition || '?'})`,
          registration: reg
        };
      }

      // Result 3: already_checked_in (yellow)
      if (reg.checkedInAt !== null) {
        return {
          result: 'already_checked_in',
          color: 'yellow',
          message: `Attendee already checked in at ${reg.checkedInAt.toISOString()}`,
          checkedInAt: reg.checkedInAt,
          checkedInBy: reg.checkedInByUser?.name || 'Staff',
          registration: reg
        };
      }

      // Race condition safe check-in: atomically update where confirmed and checkedInAt is still NULL
      const updateCount = await tx.registration.updateMany({
        where: {
          id: reg.id,
          status: 'confirmed',
          checkedInAt: null
        },
        data: {
          checkedInAt: new Date(),
          checkedInBy: req.user.id
        }
      });

      if (updateCount.count === 0) {
        // Another concurrent request checked them in
        const reloaded = await tx.registration.findUnique({
          where: { id: reg.id },
          include: {
            checkedInByUser: { select: { id: true, name: true, username: true } }
          }
        });

        return {
          result: 'already_checked_in',
          color: 'yellow',
          message: `Attendee was just checked in at ${reloaded.checkedInAt.toISOString()}`,
          checkedInAt: reloaded.checkedInAt,
          checkedInBy: reloaded.checkedInByUser?.name || 'Staff',
          registration: reloaded
        };
      }

      // Result 4: checked_in (green)
      const freshRegistration = await tx.registration.findUnique({
        where: { id: reg.id },
        include: {
          checkedInByUser: {
            select: { id: true, name: true, username: true }
          }
        }
      });

      await tx.auditLog.create({
        data: {
          staffUserId: req.user.id,
          action: 'check_in',
          targetId: reg.id,
          details: {
            ticketCode: reg.ticketCode,
            fullName: reg.fullName,
            eventId
          }
        }
      });

      return {
        result: 'checked_in',
        color: 'green',
        message: 'Attendee successfully checked in!',
        checkedInAt: freshRegistration.checkedInAt,
        registration: freshRegistration
      };
    });

    const statusCodes = {
      checked_in: 200,
      already_checked_in: 200,
      on_waitlist: 200,
      cancelled: 200,
      not_event_day: 400,
      wrong_event: 404,
      invalid_ticket: 404
    };

    return res.status(statusCodes[checkInResult.result] || 200).json(checkInResult);
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/staff/events/:id/undo-checkin
 * Undoes a check-in for a registration, resetting checkedInAt and checkedInBy.
 */
router.post('/events/:id/undo-checkin', async (req, res, next) => {
  try {
    const eventId = req.params.id;
    const { registrationId } = undoCheckInSchema.parse(req.body);

    const reg = await prisma.registration.findFirst({
      where: {
        id: registrationId,
        eventId
      }
    });

    if (!reg) {
      return res.status(404).json({ error: 'Registration not found for this event' });
    }

    if (!reg.checkedInAt) {
      return res.status(400).json({ error: 'Registration is not currently checked in' });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const resReg = await tx.registration.update({
        where: { id: registrationId },
        data: {
          checkedInAt: null,
          checkedInBy: null
        }
      });

      await tx.auditLog.create({
        data: {
          staffUserId: req.user.id,
          action: 'undo_check_in',
          targetId: registrationId,
          details: {
            ticketCode: reg.ticketCode,
            fullName: reg.fullName,
            eventId
          }
        }
      });

      return resReg;
    });

    return res.json({
      message: 'Check-in undone successfully',
      registration: updated
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/staff/registrations/:id/cancel
 * Cancels a registration. Cannot cancel if already checked in.
 * Frees one confirmed spot (spots left increases by 1) and re-indexes remaining waitlist positions.
 */
router.patch('/registrations/:id/cancel', async (req, res, next) => {
  try {
    const registrationId = req.params.id;

    const registration = await prisma.registration.findUnique({
      where: { id: registrationId },
      include: { event: true }
    });

    if (!registration) {
      return res.status(404).json({ error: 'Registration not found' });
    }

    if (registration.status === 'cancelled') {
      return res.status(400).json({ error: 'Registration is already cancelled' });
    }

    if (registration.checkedInAt !== null) {
      return res.status(400).json({
        error: 'Cannot cancel registration: attendee has already checked in'
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      // 1. Cancel the registration (frees one spot without auto-promoting)
      const cancelled = await tx.registration.update({
        where: { id: registrationId },
        data: {
          status: 'cancelled',
          cancelledAt: new Date(),
          waitlistPosition: null
        }
      });

      // Log cancellation audit
      await tx.auditLog.create({
        data: {
          staffUserId: req.user.id,
          action: 'cancel_reg',
          targetId: registrationId,
          details: {
            ticketCode: registration.ticketCode,
            fullName: registration.fullName,
            eventId: registration.eventId,
            previousStatus: registration.status
          }
        }
      });

      // 2. Re-index remaining waitlisted attendees
      await reindexWaitlist(tx, registration.eventId);

      return { cancelled };
    });

    invalidatePublicEventsCache();

    return res.json({
      message: 'Registration cancelled successfully',
      cancelledRegistration: result.cancelled
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/staff/registrations/:id/promote
 * Promotes a waitlisted attendee to confirmed when a spot is open,
 * adjusts remaining waitlist positions, sends promotion email, and logs audit.
 */
router.post('/registrations/:id/promote', async (req, res, next) => {
  try {
    const registrationId = req.params.id;

    const registration = await prisma.registration.findUnique({
      where: { id: registrationId },
      include: { event: true }
    });

    if (!registration) {
      return res.status(404).json({ error: 'Registration not found' });
    }

    if (registration.status !== 'waitlisted') {
      return res.status(400).json({
        error: `Cannot promote registration with status "${registration.status}". Only waitlisted attendees can be promoted.`
      });
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM events WHERE id = ${registration.eventId} FOR UPDATE`;

      const confirmedCount = await tx.registration.count({
        where: { eventId: registration.eventId, status: 'confirmed' }
      });

      if (confirmedCount >= registration.event.capacity) {
        const err = new Error('Event is at full capacity. Cancel a registration or increase capacity before promoting.');
        err.status = 400;
        throw err;
      }

      const promoted = await tx.registration.update({
        where: { id: registrationId },
        data: {
          status: 'confirmed',
          waitlistPosition: null
        }
      });

      await tx.auditLog.create({
        data: {
          staffUserId: req.user.id,
          action: 'promote',
          targetId: registrationId,
          details: {
            ticketCode: registration.ticketCode,
            fullName: registration.fullName,
            eventId: registration.eventId,
            previousWaitlistPosition: registration.waitlistPosition
          }
        }
      });

      // Re-index remaining waitlisted attendees
      await reindexWaitlist(tx, registration.eventId);

      return promoted;
    });

    // Send promotion email
    sendPromotionEmail(updated, registration.event, updated.ticketCode).catch((err) => {
      console.error('[Manual Promotion Email Error]', err.message);
    });

    invalidatePublicEventsCache();

    return res.json({
      message: 'Attendee successfully promoted to confirmed status',
      registration: updated
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/staff/dashboard
 * Returns stats for each event: total registered, confirmed, waitlisted, checked in, capacity.
 */
router.get('/dashboard', async (req, res, next) => {
  try {
    const closedCount = await autoCloseEndedEvents();
    if (closedCount > 0) invalidatePublicEventsCache();
    const events = await prisma.event.findMany({
      orderBy: { startsAt: 'desc' },
      include: {
        registrations: {
          select: {
            id: true,
            status: true,
            checkedInAt: true
          }
        }
      }
    });

    let overallTotal = 0;
    let overallConfirmed = 0;
    let overallWaitlisted = 0;
    let overallCancelled = 0;
    let overallCheckedIn = 0;
    let overallNoShows = 0;
    const now = new Date();

    const eventStats = events.map((event) => {
      const total = event.registrations.length;
      const confirmed = event.registrations.filter((r) => r.status === 'confirmed').length;
      const waitlisted = event.registrations.filter((r) => r.status === 'waitlisted').length;
      const cancelled = event.registrations.filter((r) => r.status === 'cancelled').length;
      const checkedIn = event.registrations.filter((r) => r.checkedInAt !== null).length;
      const hasStarted = now >= new Date(event.startsAt);
      const noShows = hasStarted ? Math.max(0, confirmed - checkedIn) : null;
      const spotsLeft = Math.max(0, event.capacity - confirmed);

      overallTotal += total;
      overallConfirmed += confirmed;
      overallWaitlisted += waitlisted;
      overallCancelled += cancelled;
      overallCheckedIn += checkedIn;
      if (noShows !== null) overallNoShows += noShows;

      return {
        id: event.id,
        title: event.title,
        venue: event.venue,
        status: event.status,
        startsAt: event.startsAt,
        endsAt: event.endsAt,
        capacity: event.capacity,
        totalRegistered: total,
        confirmed,
        waitlisted,
        cancelled,
        checkedIn,
        hasStarted,
        noShows,
        spotsLeft
      };
    });

    return res.json({
      summary: {
        totalEvents: events.length,
        totalRegistered: overallTotal,
        totalConfirmed: overallConfirmed,
        totalWaitlisted: overallWaitlisted,
        totalCancelled: overallCancelled,
        totalCheckedIn: overallCheckedIn,
        totalNoShows: overallNoShows
      },
      events: eventStats
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/staff/audit-logs
 * Organizer only: Returns audit logs with staff user details, ordered by createdAt desc.
 */
router.get('/audit-logs', authorizeRole('organizer'), async (req, res, next) => {
  try {
    const limit = parseInt(req.query.limit || '100', 10);
    const logs = await prisma.auditLog.findMany({
      take: Math.min(limit, 500),
      orderBy: { createdAt: 'desc' },
      include: {
        staffUser: {
          select: {
            id: true,
            name: true,
            username: true,
            email: true,
            role: true
          }
        }
      }
    });

    return res.json({ logs });
  } catch (error) {
    next(error);
  }
});

const inviteStaffSchema = z.object({
  email: z
    .string({ required_error: 'Gmail address is required' })
    .trim()
    .toLowerCase()
    .email('Invalid email address')
    .regex(/^[^@\s]+@gmail\.com$/i, 'Only @gmail.com addresses are allowed'),
  role: z.literal('door_staff').optional().default('door_staff')
});

/**
 * GET /api/staff/users
 * Organizer only: Lists all staff accounts and pending/recent invitations.
 */
router.get('/users', authorizeRole('organizer'), async (req, res, next) => {
  try {
    const [users, invites] = await Promise.all([
      prisma.staffUser.findMany({
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          name: true,
          username: true,
          email: true,
          role: true,
          createdAt: true
        }
      }),
      prisma.staffInvite.findMany({
        where: { acceptedAt: null },
        orderBy: { createdAt: 'desc' },
        include: {
          inviter: {
            select: { name: true, username: true }
          }
        }
      })
    ]);

    return res.json({ users, invites });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/staff/invites
 * Organizer only: Creates a single-use Gmail staff invitation and emails the setup link.
 */
router.post('/invites', authorizeRole('organizer'), async (req, res, next) => {
  try {
    const { email, role } = inviteStaffSchema.parse(req.body);

    const existingUser = await prisma.staffUser.findUnique({
      where: { email }
    });
    if (existingUser) {
      return res.status(409).json({ error: `A staff account with ${email} already exists.` });
    }

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48 hours

    // Replace any unaccepted previous invite for the same Gmail
    const invite = await prisma.$transaction(async (tx) => {
      await tx.staffInvite.deleteMany({
        where: {
          email,
          acceptedAt: null
        }
      });

      return tx.staffInvite.create({
        data: {
          email,
          role,
          token,
          invitedBy: req.user.id,
          expiresAt
        }
      });
    });

    await prisma.auditLog.create({
      data: {
        staffUserId: req.user.id,
        action: 'invite_staff',
        targetId: invite.id,
        details: { email, role }
      }
    });

    const clientOrigin = process.env.CLIENT_URL || req.headers.origin || 'http://localhost:5173';
    const inviteUrl = `${clientOrigin.replace(/\/$/, '')}/staff/accept-invite?token=${token}`;

    const inviter = await prisma.staffUser.findUnique({
      where: { id: req.user.id },
      select: { name: true, username: true }
    });

    const emailResult = await sendStaffInviteEmail({
      email,
      role,
      inviterName: inviter?.name || inviter?.username || 'Organizer',
      inviteUrl,
      expiresAt
    });

    return res.status(201).json({
      message: emailResult.sent
        ? `Invitation sent to ${email}`
        : `Invite created for ${email} (email delivery unavailable—copy the invite link below)`,
      invite,
      inviteUrl,
      emailSent: emailResult.sent,
      previewUrl: emailResult.previewUrl || null
    });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/staff/invites/:id
 * Organizer only: Revokes a pending staff invitation.
 */
router.delete('/invites/:id', authorizeRole('organizer'), async (req, res, next) => {
  try {
    const invite = await prisma.staffInvite.findUnique({
      where: { id: req.params.id }
    });

    if (!invite) {
      return res.status(404).json({ error: 'Invitation not found' });
    }
    if (invite.acceptedAt) {
      return res.status(400).json({ error: 'Cannot revoke an already accepted invitation' });
    }

    await prisma.staffInvite.delete({
      where: { id: invite.id }
    });

    return res.json({ message: 'Invitation revoked' });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/staff/users/:id
 * Organizer only: Removes a staff user (cannot delete self or the last organizer).
 */
router.delete('/users/:id', authorizeRole('organizer'), async (req, res, next) => {
  try {
    const targetId = req.params.id;
    if (targetId === req.user.id) {
      return res.status(400).json({ error: 'You cannot delete your own account' });
    }

    const target = await prisma.staffUser.findUnique({
      where: { id: targetId }
    });
    if (!target) {
      return res.status(404).json({ error: 'Staff user not found' });
    }

    if (target.role === 'organizer') {
      const organizerCount = await prisma.staffUser.count({
        where: { role: 'organizer' }
      });
      if (organizerCount <= 1) {
        return res.status(400).json({ error: 'Cannot remove the last organizer account' });
      }
    }

    await prisma.staffUser.delete({
      where: { id: targetId }
    });

    return res.json({ message: 'Staff account removed' });
  } catch (error) {
    next(error);
  }
});

export default router;
