const { prisma } = require('../../config/database');
const config = require('../../config/env');
const ApiError = require('../../utils/ApiError');
const { logAudit } = require('../audit/audit.service');

const listClasses = async (query = {}) => {
  const where = {};
  if (query.academicYear) where.academicYear = query.academicYear;

  const classes = await prisma.class.findMany({
    where,
    orderBy: { name: 'asc' },
    include: {
      sections: {
        orderBy: { name: 'asc' },
        include: {
          homeroomTeacher: {
            select: { id: true, employeeCode: true, firstName: true, lastName: true },
          },
          _count: { select: { students: true } },
        },
      },
    },
  });

  return classes.map((cls) => ({
    ...cls,
    sections: cls.sections.map((sec) => ({
      id: sec.id,
      name: sec.name,
      label: `${cls.displayName} - Section ${sec.name}`,
      value: `${cls.name}-${sec.name}`,
      capacity: sec.capacity,
      studentCount: sec._count.students,
      homeroomTeacher: sec.homeroomTeacher
        ? {
            id: sec.homeroomTeacher.id,
            name: `${sec.homeroomTeacher.firstName} ${sec.homeroomTeacher.lastName}`.trim(),
            employeeCode: sec.homeroomTeacher.employeeCode,
          }
        : null,
    })),
  }));
};

const createClass = async (payload, req) => {
  const academicYear = payload.academicYear || config.SCHOOL_ACADEMIC_YEAR;
  const displayName = payload.displayName || `Class ${payload.name}`;

  const created = await prisma.class.create({
    data: {
      name: payload.name,
      displayName,
      academicYear,
      capacity: payload.capacity || 120,
    },
  });

  await logAudit({
    req,
    action: 'CREATE',
    entity: 'Class',
    entityId: created.id,
    afterState: created,
  });

  return created;
};

const createSection = async (payload, req) => {
  const parentClass = await prisma.class.findUnique({ where: { id: payload.classId } });
  if (!parentClass) {
    throw ApiError.notFound('Class not found');
  }

  const created = await prisma.section.create({
    data: {
      name: payload.name.toUpperCase(),
      classId: payload.classId,
      homeroomTeacherId: payload.homeroomTeacherId || null,
      capacity: payload.capacity || 40,
    },
    include: {
      class: true,
      homeroomTeacher: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
    },
  });

  await logAudit({
    req,
    action: 'CREATE',
    entity: 'Section',
    entityId: created.id,
    afterState: created,
  });

  return created;
};

const updateSection = async (id, payload, req) => {
  const existing = await prisma.section.findUnique({ where: { id } });
  if (!existing) {
    throw ApiError.notFound('Section not found');
  }

  const updated = await prisma.section.update({
    where: { id },
    data: {
      ...(payload.name !== undefined && { name: payload.name.toUpperCase() }),
      ...(payload.homeroomTeacherId !== undefined && {
        homeroomTeacherId: payload.homeroomTeacherId,
      }),
      ...(payload.capacity !== undefined && { capacity: payload.capacity }),
    },
    include: {
      class: true,
      homeroomTeacher: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
    },
  });

  await logAudit({
    req,
    action: 'UPDATE',
    entity: 'Section',
    entityId: id,
    beforeState: existing,
    afterState: updated,
  });

  return updated;
};

const listSubjects = async () => {
  return prisma.subject.findMany({
    orderBy: { name: 'asc' },
    include: {
      teacher: {
        select: { id: true, firstName: true, lastName: true, employeeCode: true },
      },
    },
  });
};

const createSubject = async (payload, req) => {
  const created = await prisma.subject.create({
    data: {
      code: payload.code.toUpperCase(),
      name: payload.name,
      department: payload.department || null,
      maxMarks: payload.maxMarks || 100,
      teacherId: payload.teacherId || null,
    },
    include: {
      teacher: {
        select: { id: true, firstName: true, lastName: true },
      },
    },
  });

  await logAudit({
    req,
    action: 'CREATE',
    entity: 'Subject',
    entityId: created.id,
    afterState: created,
  });

  return created;
};

const updateSubject = async (id, payload, req) => {
  const existing = await prisma.subject.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Subject not found');

  const updated = await prisma.subject.update({
    where: { id },
    data: {
      ...(payload.code !== undefined && { code: payload.code.toUpperCase() }),
      ...(payload.name !== undefined && { name: payload.name }),
      ...(payload.department !== undefined && { department: payload.department }),
      ...(payload.maxMarks !== undefined && { maxMarks: payload.maxMarks }),
      ...(payload.teacherId !== undefined && { teacherId: payload.teacherId }),
    },
  });

  await logAudit({
    req,
    action: 'UPDATE',
    entity: 'Subject',
    entityId: id,
    beforeState: existing,
    afterState: updated,
  });

  return updated;
};

const deleteSubject = async (id, req) => {
  const existing = await prisma.subject.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Subject not found');

  await prisma.subject.delete({ where: { id } });
  await logAudit({
    req,
    action: 'DELETE',
    entity: 'Subject',
    entityId: id,
    beforeState: existing,
  });
};

module.exports = {
  listClasses,
  createClass,
  createSection,
  updateSection,
  listSubjects,
  createSubject,
  updateSubject,
  deleteSubject,
};
