const { prisma } = require('../../config/database');
const ApiError = require('../../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');
const { formatShortDate, toPlainNumber } = require('../../utils/formatters');
const { ROLES } = require('../../constants/roles');
const { logAudit } = require('../audit/audit.service');

const generateAdmissionId = async () => {
  const year = new Date().getFullYear();
  const count = await prisma.student.count();
  const next = String(count + 1).padStart(4, '0');
  const candidate = `ADM-${year}-${next}`;

  const exists = await prisma.student.findUnique({ where: { admissionId: candidate } });
  if (!exists) return candidate;

  return `ADM-${year}-${Date.now().toString().slice(-4)}`;
};

const formatStudentDTO = (student, index = null) => {
  const invoices = student.feeInvoices || [];
  const totalDue = invoices.reduce((sum, inv) => {
    if (inv.status === 'PAID') return sum;
    return sum + Math.max(0, toPlainNumber(inv.totalAmount) - toPlainNumber(inv.paidAmount));
  }, 0);

  const attendances = student.attendances || [];
  const totalAtt = attendances.length;
  const presentAtt = attendances.filter((a) =>
    ['PRESENT', 'LATE', 'HALF_DAY'].includes(a.status)
  ).length;
  const attendanceRate = totalAtt > 0 ? Number(((presentAtt / totalAtt) * 100).toFixed(1)) : 100;

  return {
    id: student.id,
    title: index !== null ? `My Children_${String(index + 1).padStart(2, '0')}` : undefined,
    admissionId: student.admissionId,
    roll: student.rollNumber,
    rollNumber: student.rollNumber,
    firstName: student.firstName,
    lastName: student.lastName,
    name: `${student.firstName} ${student.lastName}`.trim(),
    gender: student.gender,
    bloodGroup: student.bloodGroup || 'N/A',
    dateOfBirth: student.dateOfBirth ? formatShortDate(student.dateOfBirth) : null,
    admissionDate: formatShortDate(student.admissionDate),
    class: student.section?.class?.name || '',
    classDisplay: student.section?.class?.displayName || '',
    section: student.section?.name || '',
    sectionId: student.sectionId,
    classId: student.section?.classId || null,
    parentId: student.parentId,
    parentName: student.parentName,
    contact: student.parentPhone,
    parentPhone: student.parentPhone,
    parentEmail: student.parentEmail,
    email: student.email || student.parentEmail || '',
    address: student.address,
    medicalNotes: student.medicalNotes,
    status: student.status === 'ACTIVE' ? 'Active' : student.status,
    rawStatus: student.status,
    avatar:
      student.avatarUrl ||
      (student.gender === 'Female'
        ? '/assets/avatars/girl_student.svg'
        : '/assets/avatars/boy_student.svg'),
    attendanceRate,
    dueFees: Number(totalDue.toFixed(2)),
    feeStatus: totalDue > 0 ? 'Due' : 'Paid',
  };
};

const listStudents = async (query, user) => {
  const { page, limit, skip } = parsePagination(query, 20);
  const where = {};

  // Role-based row-level scoping (Zero Data Leakage per SRS)
  if (user.role === ROLES.PARENT) {
    if (!user.parentProfile) return { items: [], meta: buildPaginationMeta({ total: 0, page, limit }) };
    where.parentId = user.parentProfile.id;
  } else if (user.role === ROLES.STUDENT) {
    if (!user.studentProfile) return { items: [], meta: buildPaginationMeta({ total: 0, page, limit }) };
    where.id = user.studentProfile.id;
  }

  if (query.status) {
    where.status = query.status.toUpperCase();
  }

  if (query.gender) {
    where.gender = query.gender;
  }

  if (query.sectionId) {
    where.sectionId = query.sectionId;
  }

  if (query.classId || (query.class && query.class !== 'all')) {
    where.section = {
      ...(query.sectionId ? {} : {}),
      class: {
        ...(query.classId && { id: query.classId }),
        ...(query.class && query.class !== 'all' && { name: String(query.class) }),
      },
    };
  }

  if (query.search && query.search.trim()) {
    const q = query.search.trim();
    where.OR = [
      { firstName: { contains: q, mode: 'insensitive' } },
      { lastName: { contains: q, mode: 'insensitive' } },
      { rollNumber: { contains: q, mode: 'insensitive' } },
      { admissionId: { contains: q, mode: 'insensitive' } },
      { parentName: { contains: q, mode: 'insensitive' } },
    ];
  }

  const [students, total] = await Promise.all([
    prisma.student.findMany({
      where,
      skip,
      take: limit,
      orderBy: [{ section: { class: { name: 'asc' } } }, { rollNumber: 'asc' }],
      include: {
        section: { include: { class: true } },
        feeInvoices: { select: { status: true, totalAmount: true, paidAmount: true } },
        attendances: { select: { status: true } },
      },
    }),
    prisma.student.count({ where }),
  ]);

  let items = students.map((s) => formatStudentDTO(s));

  if (query.feeStatus && ['Paid', 'Due'].includes(query.feeStatus)) {
    items = items.filter((s) => s.feeStatus === query.feeStatus);
  }

  return {
    items,
    meta: buildPaginationMeta({ total, page, limit }),
  };
};

const getMyChildren = async (user) => {
  if (user.role === ROLES.PARENT) {
    if (!user.parentProfile) return [];
    const students = await prisma.student.findMany({
      where: { parentId: user.parentProfile.id },
      orderBy: { admissionDate: 'asc' },
      include: {
        section: { include: { class: true } },
        feeInvoices: { select: { status: true, totalAmount: true, paidAmount: true } },
        attendances: { select: { status: true } },
      },
    });
    return students.map((s, idx) => formatStudentDTO(s, idx));
  }

  if (user.role === ROLES.STUDENT && user.studentProfile) {
    const student = await prisma.student.findUnique({
      where: { id: user.studentProfile.id },
      include: {
        section: { include: { class: true } },
        feeInvoices: { select: { status: true, totalAmount: true, paidAmount: true } },
        attendances: { select: { status: true } },
      },
    });
    return student ? [formatStudentDTO(student, 0)] : [];
  }

  return [];
};

const getStudentById = async (id, user) => {
  const student = await prisma.student.findUnique({
    where: { id },
    include: {
      section: {
        include: {
          class: true,
          homeroomTeacher: {
            select: { id: true, firstName: true, lastName: true, phone: true },
          },
        },
      },
      feeInvoices: { orderBy: { dueDate: 'desc' } },
      attendances: { orderBy: { date: 'desc' }, take: 30 },
    },
  });

  if (!student) {
    throw ApiError.notFound('Student record not found');
  }

  // Enforce ownership for parent & student roles
  if (user.role === ROLES.PARENT && student.parentId !== user.parentProfile?.id) {
    throw ApiError.forbidden('You can only view your own children records');
  }
  if (user.role === ROLES.STUDENT && student.id !== user.studentProfile?.id) {
    throw ApiError.forbidden('You can only view your own student profile');
  }

  return formatStudentDTO(student);
};

const createStudent = async (payload, req) => {
  const section = await prisma.section.findUnique({
    where: { id: payload.sectionId },
    include: { class: true },
  });
  if (!section) {
    throw ApiError.notFound('Target class section not found');
  }

  const admissionId = await generateAdmissionId();

  const created = await prisma.student.create({
    data: {
      admissionId,
      rollNumber: payload.rollNumber,
      firstName: payload.firstName,
      lastName: payload.lastName,
      gender: payload.gender,
      bloodGroup: payload.bloodGroup || null,
      dateOfBirth: payload.dateOfBirth ? new Date(payload.dateOfBirth) : null,
      admissionDate: payload.admissionDate ? new Date(payload.admissionDate) : new Date(),
      email: payload.email ? payload.email.toLowerCase() : null,
      avatarUrl:
        payload.avatarUrl ||
        (payload.gender === 'Female'
          ? '/assets/avatars/girl_student.svg'
          : '/assets/avatars/boy_student.svg'),
      parentId: payload.parentId || null,
      parentName: payload.parentName,
      parentPhone: payload.parentPhone,
      parentEmail: payload.parentEmail ? payload.parentEmail.toLowerCase() : null,
      address: payload.address || null,
      medicalNotes: payload.medicalNotes || null,
      sectionId: payload.sectionId,
    },
    include: {
      section: { include: { class: true } },
      feeInvoices: true,
      attendances: true,
    },
  });

  await logAudit({
    req,
    action: 'CREATE',
    entity: 'Student',
    entityId: created.id,
    afterState: { admissionId: created.admissionId, name: `${created.firstName} ${created.lastName}`, sectionId: created.sectionId },
  });

  return formatStudentDTO(created);
};

const updateStudent = async (id, payload, req) => {
  const existing = await prisma.student.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Student not found');

  if (payload.sectionId) {
    const section = await prisma.section.findUnique({ where: { id: payload.sectionId } });
    if (!section) throw ApiError.notFound('Target section not found');
  }

  const updated = await prisma.student.update({
    where: { id },
    data: {
      ...(payload.firstName !== undefined && { firstName: payload.firstName }),
      ...(payload.lastName !== undefined && { lastName: payload.lastName }),
      ...(payload.rollNumber !== undefined && { rollNumber: payload.rollNumber }),
      ...(payload.gender !== undefined && { gender: payload.gender }),
      ...(payload.bloodGroup !== undefined && { bloodGroup: payload.bloodGroup }),
      ...(payload.dateOfBirth !== undefined && { dateOfBirth: new Date(payload.dateOfBirth) }),
      ...(payload.admissionDate !== undefined && { admissionDate: new Date(payload.admissionDate) }),
      ...(payload.email !== undefined && { email: payload.email.toLowerCase() }),
      ...(payload.avatarUrl !== undefined && { avatarUrl: payload.avatarUrl }),
      ...(payload.parentId !== undefined && { parentId: payload.parentId }),
      ...(payload.parentName !== undefined && { parentName: payload.parentName }),
      ...(payload.parentPhone !== undefined && { parentPhone: payload.parentPhone }),
      ...(payload.parentEmail !== undefined && { parentEmail: payload.parentEmail.toLowerCase() }),
      ...(payload.address !== undefined && { address: payload.address }),
      ...(payload.medicalNotes !== undefined && { medicalNotes: payload.medicalNotes }),
      ...(payload.sectionId !== undefined && { sectionId: payload.sectionId }),
      ...(payload.status !== undefined && { status: payload.status }),
    },
    include: {
      section: { include: { class: true } },
      feeInvoices: { select: { status: true, totalAmount: true, paidAmount: true } },
      attendances: { select: { status: true } },
    },
  });

  await logAudit({
    req,
    action: 'UPDATE',
    entity: 'Student',
    entityId: id,
    beforeState: { sectionId: existing.sectionId, status: existing.status, rollNumber: existing.rollNumber },
    afterState: { sectionId: updated.sectionId, status: updated.status, rollNumber: updated.rollNumber },
  });

  return formatStudentDTO(updated);
};

const deleteStudent = async (id, req) => {
  const existing = await prisma.student.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Student not found');

  await prisma.student.delete({ where: { id } });

  await logAudit({
    req,
    action: 'DELETE',
    entity: 'Student',
    entityId: id,
    beforeState: { admissionId: existing.admissionId, name: `${existing.firstName} ${existing.lastName}` },
  });
};

const promoteStudents = async (payload, req) => {
  const targetSection = await prisma.section.findUnique({
    where: { id: payload.targetSectionId },
    include: { class: true },
  });
  if (!targetSection) {
    throw ApiError.notFound('Target section not found');
  }

  const result = await prisma.student.updateMany({
    where: { id: { in: payload.studentIds } },
    data: { sectionId: payload.targetSectionId },
  });

  await logAudit({
    req,
    action: 'PROMOTE',
    entity: 'Student',
    afterState: {
      studentCount: result.count,
      targetSectionId: payload.targetSectionId,
      targetClass: `${targetSection.class.displayName} - ${targetSection.name}`,
    },
  });

  return {
    promotedCount: result.count,
    targetClass: `${targetSection.class.displayName} - ${targetSection.name}`,
  };
};

module.exports = {
  formatStudentDTO,
  listStudents,
  getMyChildren,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
  promoteStudents,
};
