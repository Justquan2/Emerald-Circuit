import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export async function getActiveEvents() {
  return prisma.event.findMany({
    where: { status: 'ACTIVE' },
    include: {
      registrations: { select: { userId: true } },
      results: true,
    },
  });
}

export async function registerForEvent(eventId: string, userId: string) {
  const event = await prisma.event.findUnique({ where: { id: eventId } });
  if (!event) throw new Error('Event not found');
  if (event.status !== 'ACTIVE' && event.status !== 'UPCOMING') throw new Error('Event is not open for registration');
  if (!event.requiresRegistration) throw new Error('Event does not require registration');

  const existing = await prisma.eventRegistration.findFirst({
    where: { eventId, userId },
  });
  if (existing) throw new Error('Already registered for this event');

  if (event.fieldSize) {
    const count = await prisma.eventRegistration.count({ where: { eventId } });
    if (count >= event.fieldSize) throw new Error('Event is full');
  }

  return prisma.eventRegistration.create({
    data: { eventId, userId },
  });
}
