import { prisma } from '../prisma.js';

/**
 * Automatically closes any published events whose endsAt timestamp has passed.
 * @returns {Promise<number>} Number of events closed
 */
export async function autoCloseEndedEvents() {
  const result = await prisma.event.updateMany({
    where: {
      status: 'published',
      endsAt: { lte: new Date() }
    },
    data: {
      status: 'closed'
    }
  });
  return result.count;
}
