const { prisma } = require('../../config/database');
const ApiError = require('../../utils/ApiError');
const { DAYS_OF_WEEK } = require('../../constants/roles');
const { logAudit } = require('../audit/audit.service');

const DAY_LABELS = {
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
  FRIDAY: 'Friday',
  SATURDAY: 'Saturday',
};

const formatSlotText = (slot) => {
  if (slot.isBreak) return slot.label || 'Lunch Break';
  if (slot.subject) {
    const teacherName = slot.teacher ? ` (${slot.teacher.firstName})` : '';
    return `${slot.subject.name}${teacherName}`;
  }
  return slot.label;
};

const buildRoutineGrid = (slots) => {
  const byDay = new Map();
  for (const day of DAYS_OF_WEEK) {
    const daySlots = slots
      .filter((s) => s.dayOfWeek === day)
      .sort((a, b) => a.periodNumber - b.periodNumber);
    if (daySlots.length === 0) continue;

    const row = { day: DAY_LABELS[day], dayOfWeek: day };
    for (const slot of daySlots) {
      row[`period${slot.periodNumber}`] = formatSlotText(slot);
    }
    byDay.set(day, row);
  }
  return Array.from(byDay.values());
};

const resolveSection = async (query) => {
  if (query.sectionId) {
    return prisma.section.findUnique({
      where: { id: query.sectionId },
      include: { class: true },
    });
  }
  if (query.classKey && query.classKey.includes('-')) {
    const [className, sectionName] = query.classKey.split('-');
    return prisma.section.findFirst({
      where: {
        name: { equals: sectionName.trim(), mode: 'insensitive' },
        class: { name: className.trim() },
      },
      include: { class: true },
    });
  }
  return prisma.section.findFirst({
    orderBy: [{ class: { name: 'asc' } }, { name: 'asc' }],
    include: { class: true },
  });
};

const getTimetable = async (query = {}) => {
  const section = await resolveSection(query);
  if (!section) {
    throw ApiError.notFound('Class section not found');
  }

  const slots = await prisma.routineSlot.findMany({
    where: { sectionId: section.id },
    orderBy: [{ dayOfWeek: 'asc' }, { periodNumber: 'asc' }],
    include: {
      subject: { select: { id: true, code: true, name: true } },
      teacher: { select: { id: true, firstName: true, lastName: true, employeeCode: true } },
    },
  });

  if (query.format === 'list') {
    return {
      section: {
        id: section.id,
        classKey: `${section.class.name}-${section.name}`,
        label: `${section.class.displayName} - Section ${section.name}`,
      },
      slots,
    };
  }

  return {
    section: {
      id: section.id,
      classKey: `${section.class.name}-${section.name}`,
      label: `${section.class.displayName} - Section ${section.name}`,
    },
    routine: buildRoutineGrid(slots),
    slots,
  };
};

const getTeacherRoutine = async (teacherId) => {
  const teacher = await prisma.teacher.findUnique({ where: { id: teacherId } });
  if (!teacher) throw ApiError.notFound('Teacher not found');

  const slots = await prisma.routineSlot.findMany({
    where: { teacherId },
    orderBy: [{ dayOfWeek: 'asc' }, { periodNumber: 'asc' }],
    include: {
      subject: { select: { id: true, name: true, code: true } },
      section: { include: { class: true } },
    },
  });

  return {
    teacher: {
      id: teacher.id,
      name: `${teacher.firstName} ${teacher.lastName}`.trim(),
      employeeCode: teacher.employeeCode,
    },
    routine: buildRoutineGrid(
      slots.map((s) => ({
        ...s,
        label: s.subject
          ? `${s.subject.name} (${s.section.class.displayName}-${s.section.name})`
          : s.label,
        teacher: null,
      }))
    ),
    slots,
  };
};

const assertNoCollision = async ({ sectionId, dayOfWeek, periodNumber, teacherId, room, excludeId = null }) => {
  if (teacherId) {
    const teacherConflict = await prisma.routineSlot.findFirst({
      where: {
        teacherId,
        dayOfWeek,
        periodNumber,
        ...(excludeId && { id: { not: excludeId } }),
      },
      include: { section: { include: { class: true } } },
    });

    if (teacherConflict) {
      throw ApiError.conflict(
        `Teacher is already scheduled for ${teacherConflict.section.class.displayName}-${teacherConflict.section.name} on ${dayOfWeek} Period ${periodNumber}`,
        null,
        'TEACHER_SCHEDULE_CONFLICT'
      );
    }
  }

  if (room) {
    const roomConflict = await prisma.routineSlot.findFirst({
      where: {
        room,
        dayOfWeek,
        periodNumber,
        ...(excludeId && { id: { not: excludeId } }),
      },
      include: { section: { include: { class: true } } },
    });

    if (roomConflict) {
      throw ApiError.conflict(
        `Room "${room}" is already occupied on ${dayOfWeek} Period ${periodNumber}`,
        null,
        'ROOM_SCHEDULE_CONFLICT'
      );
    }
  }

  const slotConflict = await prisma.routineSlot.findFirst({
    where: {
      sectionId,
      dayOfWeek,
      periodNumber,
      ...(excludeId && { id: { not: excludeId } }),
    },
  });

  if (slotConflict) {
    throw ApiError.conflict(
      `Period ${periodNumber} on ${dayOfWeek} is already occupied for this section`,
      null,
      'SLOT_CONFLICT'
    );
  }
};

const createSlot = async (payload, req) => {
  await assertNoCollision(payload);

  const created = await prisma.routineSlot.create({
    data: {
      sectionId: payload.sectionId,
      dayOfWeek: payload.dayOfWeek,
      periodNumber: payload.periodNumber,
      startTime: payload.startTime,
      endTime: payload.endTime,
      label: payload.label,
      isBreak: payload.isBreak,
      subjectId: payload.isBreak ? null : payload.subjectId || null,
      teacherId: payload.isBreak ? null : payload.teacherId || null,
      room: payload.room || null,
    },
    include: {
      subject: true,
      teacher: { select: { id: true, firstName: true, lastName: true } },
      section: { include: { class: true } },
    },
  });

  await logAudit({
    req,
    action: 'CREATE',
    entity: 'RoutineSlot',
    entityId: created.id,
    afterState: payload,
  });

  return created;
};

const updateSlot = async (id, payload, req) => {
  const existing = await prisma.routineSlot.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Routine slot not found');

  await assertNoCollision({
    sectionId: payload.sectionId ?? existing.sectionId,
    dayOfWeek: payload.dayOfWeek ?? existing.dayOfWeek,
    periodNumber: payload.periodNumber ?? existing.periodNumber,
    teacherId: payload.teacherId !== undefined ? payload.teacherId : existing.teacherId,
    room: payload.room !== undefined ? payload.room : existing.room,
    excludeId: id,
  });

  const updated = await prisma.routineSlot.update({
    where: { id },
    data: payload,
    include: {
      subject: true,
      teacher: { select: { id: true, firstName: true, lastName: true } },
      section: { include: { class: true } },
    },
  });

  await logAudit({
    req,
    action: 'UPDATE',
    entity: 'RoutineSlot',
    entityId: id,
    beforeState: existing,
    afterState: updated,
  });

  return updated;
};

const deleteSlot = async (id, req) => {
  const existing = await prisma.routineSlot.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Routine slot not found');

  await prisma.routineSlot.delete({ where: { id } });
  await logAudit({
    req,
    action: 'DELETE',
    entity: 'RoutineSlot',
    entityId: id,
    beforeState: existing,
  });
};

module.exports = {
  buildRoutineGrid,
  getTimetable,
  getTeacherRoutine,
  createSlot,
  updateSlot,
  deleteSlot,
};
