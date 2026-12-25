const { prisma } = require('../../config/database');
const config = require('../../config/env');
const ApiError = require('../../utils/ApiError');
const { calculateGrade, getGradeRemark } = require('../../utils/grading');
const { toPlainNumber } = require('../../utils/formatters');
const { ROLES } = require('../../constants/roles');
const { logAudit } = require('../audit/audit.service');

const formatDateRange = (start, end) => {
  const fmt = (d) =>
    new Date(d).toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
  return `${fmt(start)} - ${fmt(end)}`;
};

const formatExamDTO = (exam) => ({
  id: exam.id,
  name: exam.name,
  examType: exam.examType,
  academicYear: exam.academicYear,
  startDate: exam.startDate.toISOString().slice(0, 10),
  endDate: exam.endDate.toISOString().slice(0, 10),
  date: formatDateRange(exam.startDate, exam.endDate),
  classes: exam.participatingLabel,
  participatingClasses: exam.examClasses?.map((ec) => ec.class.displayName) || [],
  status: exam.status.charAt(0) + exam.status.slice(1).toLowerCase(),
  rawStatus: exam.status,
  resultStatus:
    exam.resultStatus === 'DRAFT'
      ? 'Pending'
      : exam.resultStatus.charAt(0) + exam.resultStatus.slice(1).toLowerCase(),
  rawResultStatus: exam.resultStatus,
  publishedAt: exam.publishedAt,
  markCount: exam._count?.marks ?? undefined,
});

const listExams = async (query = {}) => {
  const where = {};
  if (query.status) where.status = query.status.toUpperCase();
  if (query.resultStatus) where.resultStatus = query.resultStatus.toUpperCase();
  if (query.academicYear) where.academicYear = query.academicYear;

  const exams = await prisma.exam.findMany({
    where,
    orderBy: { startDate: 'desc' },
    include: {
      examClasses: { include: { class: { select: { id: true, name: true, displayName: true } } } },
      _count: { select: { marks: true } },
    },
  });

  return exams.map(formatExamDTO);
};

const createExam = async (payload, req) => {
  const startDate = new Date(payload.startDate);
  const endDate = new Date(payload.endDate);
  if (endDate < startDate) {
    throw ApiError.badRequest('Exam end date cannot be earlier than start date');
  }

  const created = await prisma.exam.create({
    data: {
      name: payload.name,
      examType: payload.examType,
      academicYear: payload.academicYear || config.SCHOOL_ACADEMIC_YEAR,
      startDate,
      endDate,
      participatingLabel: payload.participatingLabel,
      status: payload.status,
      ...(payload.classIds?.length && {
        examClasses: {
          create: payload.classIds.map((classId) => ({ classId })),
        },
      }),
    },
    include: {
      examClasses: { include: { class: { select: { id: true, name: true, displayName: true } } } },
      _count: { select: { marks: true } },
    },
  });

  await logAudit({
    req,
    action: 'CREATE',
    entity: 'Exam',
    entityId: created.id,
    afterState: { name: created.name, examType: created.examType },
  });

  return formatExamDTO(created);
};

const updateExam = async (id, payload, req) => {
  const existing = await prisma.exam.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Examination not found');

  const updated = await prisma.exam.update({
    where: { id },
    data: {
      ...(payload.name !== undefined && { name: payload.name }),
      ...(payload.examType !== undefined && { examType: payload.examType }),
      ...(payload.startDate !== undefined && { startDate: new Date(payload.startDate) }),
      ...(payload.endDate !== undefined && { endDate: new Date(payload.endDate) }),
      ...(payload.participatingLabel !== undefined && { participatingLabel: payload.participatingLabel }),
      ...(payload.status !== undefined && { status: payload.status }),
    },
    include: {
      examClasses: { include: { class: { select: { id: true, name: true, displayName: true } } } },
      _count: { select: { marks: true } },
    },
  });

  await logAudit({
    req,
    action: 'UPDATE',
    entity: 'Exam',
    entityId: id,
    beforeState: existing,
    afterState: updated,
  });

  return formatExamDTO(updated);
};

const publishExamResults = async (id, req) => {
  const existing = await prisma.exam.findUnique({ where: { id } });
  if (!existing) throw ApiError.notFound('Examination not found');

  const updated = await prisma.$transaction(async (tx) => {
    await tx.examMark.updateMany({
      where: { examId: id },
      data: { isPublished: true },
    });

    return tx.exam.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        resultStatus: 'PUBLISHED',
        publishedAt: new Date(),
      },
      include: {
        examClasses: { include: { class: { select: { id: true, name: true, displayName: true } } } },
        _count: { select: { marks: true } },
      },
    });
  });

  await logAudit({
    req,
    action: 'PUBLISH',
    entity: 'Exam',
    entityId: id,
    afterState: { resultStatus: 'PUBLISHED', publishedAt: updated.publishedAt },
  });

  return formatExamDTO(updated);
};

const saveBulkMarks = async (examId, payload, req) => {
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam) throw ApiError.notFound('Examination not found');

  if (exam.resultStatus === 'LOCKED') {
    throw ApiError.forbidden('Exam results are locked and cannot be modified');
  }

  // Server-side marks range validation against maxMarks
  for (const entry of payload.marks) {
    if (entry.marksObtained > entry.maxMarks) {
      throw ApiError.badRequest(
        `marksObtained (${entry.marksObtained}) cannot exceed maxMarks (${entry.maxMarks})`
      );
    }
  }

  const saved = await prisma.$transaction(
    payload.marks.map((entry) => {
      const grade = calculateGrade(entry.marksObtained, entry.maxMarks);
      return prisma.examMark.upsert({
        where: {
          examId_studentId_subjectId: {
            examId,
            studentId: entry.studentId,
            subjectId: entry.subjectId,
          },
        },
        update: {
          maxMarks: entry.maxMarks,
          marksObtained: entry.marksObtained,
          grade,
          remarks: entry.remarks || null,
          enteredById: req.user.id,
        },
        create: {
          examId,
          studentId: entry.studentId,
          subjectId: entry.subjectId,
          maxMarks: entry.maxMarks,
          marksObtained: entry.marksObtained,
          grade,
          remarks: entry.remarks || null,
          isPublished: exam.resultStatus === 'PUBLISHED',
          enteredById: req.user.id,
        },
      });
    })
  );

  await logAudit({
    req,
    action: 'UPSERT_BULK',
    entity: 'ExamMark',
    entityId: examId,
    afterState: { count: saved.length },
  });

  return { examId, savedCount: saved.length };
};

const getExamMarks = async (examId, query = {}) => {
  const exam = await prisma.exam.findUnique({ where: { id: examId } });
  if (!exam) throw ApiError.notFound('Examination not found');

  const where = { examId };
  if (query.studentId) where.studentId = query.studentId;
  if (query.subjectId) where.subjectId = query.subjectId;

  const marks = await prisma.examMark.findMany({
    where,
    include: {
      student: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          rollNumber: true,
          section: { select: { name: true, class: { select: { displayName: true } } } },
        },
      },
      subject: { select: { id: true, code: true, name: true } },
    },
    orderBy: [{ student: { rollNumber: 'asc' } }, { subject: { name: 'asc' } }],
  });

  return marks.map((m) => ({
    id: m.id,
    examId: m.examId,
    studentId: m.studentId,
    studentName: `${m.student.firstName} ${m.student.lastName}`.trim(),
    roll: m.student.rollNumber,
    class: `${m.student.section.class.displayName} - ${m.student.section.name}`,
    subjectId: m.subjectId,
    subject: m.subject.name,
    maxMarks: m.maxMarks,
    marksObtained: toPlainNumber(m.marksObtained),
    grade: m.grade,
    remarks: m.remarks,
    isPublished: m.isPublished,
  }));
};

const getReportCard = async (examId, studentId, user) => {
  const [exam, student] = await Promise.all([
    prisma.exam.findUnique({ where: { id: examId } }),
    prisma.student.findUnique({
      where: { id: studentId },
      include: { section: { include: { class: true } } },
    }),
  ]);

  if (!exam) throw ApiError.notFound('Examination not found');
  if (!student) throw ApiError.notFound('Student not found');

  // Role-based access & publish visibility check
  if (user.role === ROLES.PARENT) {
    if (student.parentId !== user.parentProfile?.id) {
      throw ApiError.forbidden('You can only view report cards for your own children');
    }
    if (exam.resultStatus === 'DRAFT') {
      throw ApiError.forbidden('Results for this examination have not been published yet');
    }
  } else if (user.role === ROLES.STUDENT) {
    if (student.id !== user.studentProfile?.id) {
      throw ApiError.forbidden('You can only view your own report card');
    }
    if (exam.resultStatus === 'DRAFT') {
      throw ApiError.forbidden('Results for this examination have not been published yet');
    }
  }

  const marks = await prisma.examMark.findMany({
    where: { examId, studentId },
    include: { subject: true },
    orderBy: { subject: { name: 'asc' } },
  });

  const subjects = marks.map((m) => ({
    subjectId: m.subjectId,
    subject: m.subject.name,
    maxMarks: m.maxMarks,
    marksObtained: toPlainNumber(m.marksObtained),
    grade: m.grade,
    remarks: m.remarks || '',
  }));

  const totalObtained = subjects.reduce((sum, s) => sum + s.marksObtained, 0);
  const totalMax = subjects.reduce((sum, s) => sum + s.maxMarks, 0);
  const percentage = totalMax > 0 ? Number(((totalObtained / totalMax) * 100).toFixed(1)) : 0;
  const overallGrade = calculateGrade(totalObtained, totalMax);
  const hasFailedSubject = subjects.some((s) => s.grade === 'F');

  return {
    schoolName: config.SCHOOL_NAME,
    studentId: student.id,
    studentName: `${student.firstName} ${student.lastName}`.trim(),
    roll: `#${student.rollNumber}`,
    admissionId: student.admissionId,
    class: `${student.section.class.displayName} - Section ${student.section.name}`,
    examId: exam.id,
    exam: exam.name,
    resultStatus: exam.resultStatus,
    publishedAt: exam.publishedAt,
    subjects,
    totalObtained,
    totalMax,
    percentage,
    overallGrade,
    overallRemark: getGradeRemark(overallGrade),
    status: subjects.length === 0 ? 'PENDING' : hasFailedSubject ? 'FAIL' : 'PASS',
  };
};

module.exports = {
  listExams,
  createExam,
  updateExam,
  publishExamResults,
  saveBulkMarks,
  getExamMarks,
  getReportCard,
};
