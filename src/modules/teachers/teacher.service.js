const { prisma } = require('../../config/database');
const ApiError = require('../../utils/ApiError');
const { hashPassword } = require('../../utils/password');
const { formatShortDate } = require('../../utils/formatters');
const { ROLES } = require('../../constants/roles');
const { logAudit } = require('../audit/audit.service');

const formatTeacherDTO = (teacher) => ({
  id: teacher.id,
  employeeCode: teacher.employeeCode,
  firstName: teacher.firstName,
  lastName: teacher.lastName,
  name: `${teacher.firstName} ${teacher.lastName}`.trim(),
  gender: teacher.gender,
  subject: teacher.subjectSpecialty,
  subjectSpecialty: teacher.subjectSpecialty,
  classAssigned: teacher.homeroomSection
    ? `${teacher.homeroomSection.class.displayName} - ${teacher.homeroomSection.name}`
    : 'Unassigned',
  homeroomSectionId: teacher.homeroomSection?.id || null,
  email: teacher.user?.email || '',
  phone: teacher.phone,
  qualification: teacher.qualification,
  joiningDate: formatShortDate(teacher.joiningDate),
  avatar: teacher.avatarUrl || '/assets/avatars/teacher.svg',
  isActive: teacher.user?.isActive ?? true,
  subjects: teacher.subjects || [],
});

const generateEmployeeCode = async () => {
  const count = await prisma.teacher.count();
  const code = `TCH${String(count + 1).padStart(2, '0')}`;
  const exists = await prisma.teacher.findUnique({ where: { employeeCode: code } });
  if (!exists) return code;
  return `TCH${Date.now().toString().slice(-4)}`;
};

const listTeachers = async (query = {}) => {
  const where = {};
  if (query.search && query.search.trim()) {
    const q = query.search.trim();
    where.OR = [
      { firstName: { contains: q, mode: 'insensitive' } },
      { lastName: { contains: q, mode: 'insensitive' } },
      { employeeCode: { contains: q, mode: 'insensitive' } },
      { subjectSpecialty: { contains: q, mode: 'insensitive' } },
    ];
  }

  const teachers = await prisma.teacher.findMany({
    where,
    orderBy: { employeeCode: 'asc' },
    include: {
      user: { select: { email: true, isActive: true } },
      homeroomSection: { include: { class: true } },
      subjects: { select: { id: true, code: true, name: true } },
    },
  });

  return teachers.map(formatTeacherDTO);
};

const getTeacherById = async (id) => {
  const teacher = await prisma.teacher.findUnique({
    where: { id },
    include: {
      user: { select: { email: true, isActive: true } },
      homeroomSection: { include: { class: true } },
      subjects: { select: { id: true, code: true, name: true } },
    },
  });

  if (!teacher) throw ApiError.notFound('Teacher profile not found');
  return formatTeacherDTO(teacher);
};

const createTeacher = async (payload, req) => {
  const employeeCode = await generateEmployeeCode();
  const passwordHash = await hashPassword(payload.password);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email: payload.email.toLowerCase(),
        loginId: employeeCode,
        passwordHash,
        role: ROLES.TEACHER,
        displayName: `${payload.firstName} ${payload.lastName}`.trim(),
        avatarUrl: payload.avatarUrl || '/assets/avatars/teacher.svg',
      },
    });

    const teacher = await tx.teacher.create({
      data: {
        userId: user.id,
        employeeCode,
        firstName: payload.firstName,
        lastName: payload.lastName,
        gender: payload.gender,
        phone: payload.phone,
        subjectSpecialty: payload.subjectSpecialty,
        qualification: payload.qualification,
        joiningDate: payload.joiningDate ? new Date(payload.joiningDate) : new Date(),
        avatarUrl: payload.avatarUrl || '/assets/avatars/teacher.svg',
      },
    });

    if (payload.homeroomSectionId) {
      await tx.section.update({
        where: { id: payload.homeroomSectionId },
        data: { homeroomTeacherId: teacher.id },
      });
    }

    return tx.teacher.findUnique({
      where: { id: teacher.id },
      include: {
        user: { select: { email: true, isActive: true } },
        homeroomSection: { include: { class: true } },
        subjects: { select: { id: true, code: true, name: true } },
      },
    });
  });

  await logAudit({
    req,
    action: 'CREATE',
    entity: 'Teacher',
    entityId: created.id,
    afterState: { employeeCode: created.employeeCode, email: payload.email },
  });

  return formatTeacherDTO(created);
};

const updateTeacher = async (id, payload, req) => {
  const existing = await prisma.teacher.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Teacher not found');

  const updated = await prisma.$transaction(async (tx) => {
    await tx.teacher.update({
      where: { id },
      data: {
        ...(payload.firstName !== undefined && { firstName: payload.firstName }),
        ...(payload.lastName !== undefined && { lastName: payload.lastName }),
        ...(payload.gender !== undefined && { gender: payload.gender }),
        ...(payload.phone !== undefined && { phone: payload.phone }),
        ...(payload.subjectSpecialty !== undefined && { subjectSpecialty: payload.subjectSpecialty }),
        ...(payload.qualification !== undefined && { qualification: payload.qualification }),
        ...(payload.joiningDate !== undefined && { joiningDate: new Date(payload.joiningDate) }),
        ...(payload.avatarUrl !== undefined && { avatarUrl: payload.avatarUrl }),
      },
    });

    if (payload.firstName || payload.lastName) {
      const displayName = `${payload.firstName ?? existing.firstName} ${payload.lastName ?? existing.lastName}`.trim();
      await tx.user.update({
        where: { id: existing.userId },
        data: { displayName },
      });
    }

    if (payload.homeroomSectionId !== undefined) {
      await tx.section.updateMany({
        where: { homeroomTeacherId: id },
        data: { homeroomTeacherId: null },
      });
      if (payload.homeroomSectionId) {
        await tx.section.update({
          where: { id: payload.homeroomSectionId },
          data: { homeroomTeacherId: id },
        });
      }
    }

    return tx.teacher.findUnique({
      where: { id },
      include: {
        user: { select: { email: true, isActive: true } },
        homeroomSection: { include: { class: true } },
        subjects: { select: { id: true, code: true, name: true } },
      },
    });
  });

  await logAudit({
    req,
    action: 'UPDATE',
    entity: 'Teacher',
    entityId: id,
    afterState: payload,
  });

  return formatTeacherDTO(updated);
};

const deleteTeacher = async (id, req) => {
  const existing = await prisma.teacher.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Teacher not found');

  await prisma.user.delete({ where: { id: existing.userId } });

  await logAudit({
    req,
    action: 'DELETE',
    entity: 'Teacher',
    entityId: id,
    beforeState: { employeeCode: existing.employeeCode },
  });
};

module.exports = {
  listTeachers,
  getTeacherById,
  createTeacher,
  updateTeacher,
  deleteTeacher,
};
