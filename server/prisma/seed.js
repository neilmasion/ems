import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import { generateTicketCode } from '../src/utils/ticketCode.js';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting database seeding...');

  const adminPassword = process.env.ADMIN_PASSWORD;
  const doorStaffPassword = process.env.DOOR_STAFF_PASSWORD;
  if (!adminPassword || !doorStaffPassword) {
    throw new Error('ADMIN_PASSWORD and DOOR_STAFF_PASSWORD must be set in server/.env');
  }

  // 1. Seed Staff Users
  const adminPasswordHash = await bcrypt.hash(adminPassword, 12);
  const admin = await prisma.staffUser.upsert({
    where: { username: 'admin' },
    update: {
      name: 'Admin User',
      passwordHash: adminPasswordHash,
      role: 'organizer'
    },
    create: {
      name: 'Admin User',
      username: 'admin',
      passwordHash: adminPasswordHash,
      role: 'organizer'
    }
  });
  console.log(`Seeded staff user: ${admin.username} (${admin.role})`);

  const doorStaffPasswordHash = await bcrypt.hash(doorStaffPassword, 12);
  const doorStaff = await prisma.staffUser.upsert({
    where: { username: 'doorstaff' },
    update: {
      name: 'Door Staff',
      passwordHash: doorStaffPasswordHash,
      role: 'door_staff'
    },
    create: {
      name: 'Door Staff',
      username: 'doorstaff',
      passwordHash: doorStaffPasswordHash,
      role: 'door_staff'
    }
  });
  console.log(`Seeded staff user: ${doorStaff.username} (${doorStaff.role})`);

  // 2. Seed Events
  const events = [
    {
      title: 'Cebu Dev Meetup 2026',
      venue: 'Ayala Center Cebu, Function Room 2',
      startsAt: new Date('2026-12-15T18:00:00+08:00'),
      endsAt: new Date('2026-12-15T21:00:00+08:00'),
      capacity: 30,
      status: 'published',
      imageUrl: '/images/cebu-dev-meetup.webp',
      description: 'Monthly developer meetup covering web technologies, cloud, and AI. Network with local developers and learn about the latest trends.'
    },
    {
      title: 'React Workshop: Building Modern UIs',
      venue: 'IT Park Cebu, Tower 1 Conference Room',
      startsAt: new Date('2026-12-20T09:00:00+08:00'),
      endsAt: new Date('2026-12-20T17:00:00+08:00'),
      capacity: 3,
      status: 'published',
      imageUrl: '/images/react-workshop.jpg',
      description: 'Hands-on React workshop for intermediate developers. Build a complete project from scratch.'
    },
    {
      title: 'AI & Machine Learning Bootcamp',
      venue: 'Cebu Business Park, Innovation Hub',
      startsAt: new Date('2027-01-10T09:00:00+08:00'),
      endsAt: new Date('2027-01-11T17:00:00+08:00'),
      capacity: 50,
      status: 'draft',
      imageUrl: '/images/ai-ml-bootcamp.webp',
      description: 'Intensive bootcamp exploring AI, machine learning, and LLMs for enterprise applications.'
    },
    {
      title: 'Cebu Cloud & DevOps Summit 2026',
      venue: 'Radisson Blu Cebu, Grand Ballroom',
      startsAt: new Date('2026-11-10T09:00:00+08:00'),
      endsAt: new Date('2026-11-10T17:00:00+08:00'),
      capacity: 80,
      status: 'published',
      imageUrl: '/images/cebu-cloud-devops.jpg',
      description: 'Full-day conference on Kubernetes, CI/CD pipelines, and cloud-native architecture.'
    }
  ];

  for (const eventData of events) {
    const existing = await prisma.event.findFirst({
      where: { title: eventData.title }
    });

    if (existing) {
      await prisma.event.update({
        where: { id: existing.id },
        data: eventData
      });
      console.log(`Updated event: "${eventData.title}" (${eventData.status})`);
    } else {
      await prisma.event.create({
        data: eventData
      });
      console.log(`Created event: "${eventData.title}" (${eventData.status})`);
    }
  }

  // 3. Seed registrations for React Workshop so testers have a seeded Full event
  const reactWorkshop = await prisma.event.findFirst({
    where: { title: 'React Workshop: Building Modern UIs' }
  });

  if (reactWorkshop) {
    const existingConfirmed = await prisma.registration.count({
      where: { eventId: reactWorkshop.id, status: 'confirmed' }
    });

    if (existingConfirmed < reactWorkshop.capacity) {
      const sampleAttendees = [
        { fullName: 'Maria Santos', email: 'maria.santos@example.com', mobile: '09171234567' },
        { fullName: 'Juan Dela Cruz', email: 'juan.delacruz@example.com', mobile: '09182345678' },
        { fullName: 'Ana Reyes', email: 'ana.reyes@example.com', mobile: '09193456789' }
      ];

      let filled = existingConfirmed;
      for (const attendee of sampleAttendees) {
        if (filled >= reactWorkshop.capacity) break;
        const alreadyExists = await prisma.registration.findUnique({
          where: { eventId_email: { eventId: reactWorkshop.id, email: attendee.email } }
        });
        if (!alreadyExists) {
          await prisma.registration.create({
            data: {
              eventId: reactWorkshop.id,
              fullName: attendee.fullName,
              email: attendee.email,
              mobile: attendee.mobile,
              ticketCode: generateTicketCode('RCT'),
              status: 'confirmed'
            }
          });
          filled++;
        }
      }
      console.log(`Seeded React Workshop registrations (${filled}/${reactWorkshop.capacity} confirmed)`);
    }
  }

  console.log('Database seeding completed successfully.');
}

main()
  .catch((e) => {
    console.error('Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
