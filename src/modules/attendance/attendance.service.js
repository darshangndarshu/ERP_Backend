const { prisma } = require('../../config/database');
const config = require('../../config/env');
const ApiError = require('../../utils/ApiError');
const { parseDateOnly } = require('../../utils/formatters');
const { ROLES } = require('../../constants/roles');
const { logAudit } = require('../audit/audit.service');

const STATUS_LABEL = {
  PRESENT: 'Present',
  ABSENT: 'Absent',
  LATE: 'Late',
  HALF_DAY: 'Half-Day',
  LEAVE: 'Leave',
};

const resolveSection = async (query) => {
  if (query.sectionId) {
    return prisma.section.findUnique({
      where: { id: query.sectionId },
      include: { class: true },
    });
  }

  // Supports frontend filter style like "6-B"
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

  if (query.className && query.sectionName) {
    return prisma.section.findFirst({
      where: {
        name: { equals: query.sectionName.trim(), mode: 'insensitive' },
        class: { name: query.className.trim() },
      },
      include: { class: true },
    });
  }

  return prisma.section.findFirst({
    orderBy: [{ class: { name: 'asc' } }, { name: 'asc' }],
    include: { class: true },
  });
};

const getAttendanceRegister = async (query) => {
  const section = await resolveSection(query);
  if (!section) {
    throw ApiError.notFound('Class section not found');
  }

  const targetDate = parseDateOnly(query.date);

  const students = await prisma.student.findMany({
    where: { sectionId: section.id, status: 'ACTIVE' },
    orderBy: { rollNumber: 'asc' },
    include: {
      attendances: {
        where: { date: targetDate },
        take: 1,
      },
    },
  });

  const records = students.map((student) => {
    const entry = student.attendances[0];
    return {
      id: student.id,
      studentId: student.id,
      roll: student.rollNumber,
      name: `${student.firstName} ${student.lastName}`.trim(),
      status: entry ? STATUS_LABEL[entry.status] : 'Present',
      statusCode: entry ? entry.status : 'PRESENT',
      note: entry?.remarks || 'Regular',
      remarks: entry?.remarks || '',
      isSaved: Boolean(entry),
    };
  });

  const summary = {
    total: records.length,
    present: records.filter((r) => r.statusCode === 'PRESENT').length,
    absent: records.filter((r) => r.statusCode === 'ABSENT').length,
    late: records.filter((r) => r.statusCode === 'LATE').length,
    leave: records.filter((r) => r.statusCode === 'LEAVE').length,
  };

  return {
    section: {
      id: section.id,
      classKey: `${section.class.name}-${section.name}`,
      label: `${section.class.displayName} - Section ${section.name}`,
    },
    date: targetDate.toISOString().slice(0, 10),
    summary,
    records,
  };
};

const saveBulkAttendance = async (payload, req) => {
  const targetDate = parseDateOnly(payload.date);

  const saved = await prisma.$transaction(
    payload.records.map((rec) =>
      prisma.attendance.upsert({
        where: {
          studentId_date: {
            studentId: rec.studentId,
            date: targetDate,
          },
        },
        update: {
          status: rec.status,
          remarks: rec.remarks || null,
          markedById: req.user.id,
        },
        create: {
          studentId: rec.studentId,
          date: targetDate,
          status: rec.status,
          remarks: rec.remarks || null,
          markedById: req.user.id,
        },
      })
    )
  );

  await logAudit({
    req,
    action: 'UPSERT_BULK',
    entity: 'Attendance',
    entityId: payload.sectionId || null,
    afterState: {
      date: targetDate.toISOString().slice(0, 10),
      count: saved.length,
    },
  });

  return {
    date: targetDate.toISOString().slice(0, 10),
    savedCount: saved.length,
  };
};

const getStudentAttendanceSummary = async (studentId, user) => {
  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: { section: { include: { class: true } } },
  });

  if (!student) throw ApiError.notFound('Student not found');

  if (user.role === ROLES.PARENT && student.parentId !== user.parentProfile?.id) {
    throw ApiError.forbidden('You can only view attendance for your own children');
  }
  if (user.role === ROLES.STUDENT && student.id !== user.studentProfile?.id) {
    throw ApiError.forbidden('You can only view your own attendance');
  }

  const history = await prisma.attendance.findMany({
    where: { studentId },
    orderBy: { date: 'desc' },
    take: 90,
  });

  const totalDays = history.length;
  const presentDays = history.filter((h) =>
    ['PRESENT', 'LATE', 'HALF_DAY'].includes(h.status)
  ).length;
  const absentDays = history.filter((h) => h.status === 'ABSENT').length;
  const leaveDays = history.filter((h) => h.status === 'LEAVE').length;
  const percentage = totalDays > 0 ? Number(((presentDays / totalDays) * 100).toFixed(1)) : 100;

  return {
    student: {
      id: student.id,
      name: `${student.firstName} ${student.lastName}`.trim(),
      roll: student.rollNumber,
      class: `${student.section.class.displayName} - ${student.section.name}`,
    },
    stats: {
      totalDays,
      presentDays,
      absentDays,
      leaveDays,
      percentage,
      belowThreshold: totalDays > 0 && percentage < config.MIN_ATTENDANCE_THRESHOLD,
      threshold: config.MIN_ATTENDANCE_THRESHOLD,
    },
    history: history.map((h) => ({
      id: h.id,
      date: h.date.toISOString().slice(0, 10),
      status: STATUS_LABEL[h.status],
      statusCode: h.status,
      remarks: h.remarks || '',
    })),
  };
};

const getLowAttendanceAlerts = async () => {
  const students = await prisma.student.findMany({
    where: { status: 'ACTIVE' },
    include: {
      section: { include: { class: true } },
      attendances: { select: { status: true } },
    },
  });

  return students
    .map((s) => {
      const total = s.attendances.length;
      if (total === 0) return null;
      const present = s.attendances.filter((a) =>
        ['PRESENT', 'LATE', 'HALF_DAY'].includes(a.status)
      ).length;
      const percentage = Number(((present / total) * 100).toFixed(1));
      if (percentage >= config.MIN_ATTENDANCE_THRESHOLD) return null;

      return {
        studentId: s.id,
        admissionId: s.admissionId,
        roll: s.rollNumber,
        name: `${s.firstName} ${s.lastName}`.trim(),
        class: `${s.section.class.displayName} - ${s.section.name}`,
        parentName: s.parentName,
        parentPhone: s.parentPhone,
        totalDays: total,
        presentDays: present,
        percentage,
        threshold: config.MIN_ATTENDANCE_THRESHOLD,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.percentage - b.percentage);
};

module.exports = {
  getAttendanceRegister,
  saveBulkAttendance,
  getStudentAttendanceSummary,
  getLowAttendanceAlerts,
};
