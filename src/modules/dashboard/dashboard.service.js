const { prisma } = require('../../config/database');
const config = require('../../config/env');
const { toPlainNumber, parseDateOnly } = require('../../utils/formatters');
const { formatStudentDTO } = require('../students/student.service');
const { formatInvoiceDTO } = require('../fees/fee.service');
const { formatNoticeDTO } = require('../notices/notice.service');
const { buildRoutineGrid } = require('../timetable/timetable.service');

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const getAdminDashboard = async () => {
  const today = parseDateOnly(new Date());

  const [
    totalStudents,
    totalTeachers,
    boysCount,
    girlsCount,
    feePayments,
    schoolExpenses,
    todayAttendances,
    recentStudents,
  ] = await Promise.all([
    prisma.student.count({ where: { status: 'ACTIVE' } }),
    prisma.teacher.count(),
    prisma.student.count({ where: { status: 'ACTIVE', gender: 'Male' } }),
    prisma.student.count({ where: { status: 'ACTIVE', gender: 'Female' } }),
    prisma.feePayment.findMany({ select: { amount: true, paidAt: true } }),
    prisma.schoolExpense.findMany({ select: { amount: true, expenseDate: true } }),
    prisma.attendance.findMany({ where: { date: today }, select: { status: true } }),
    prisma.student.findMany({
      take: 6,
      orderBy: { createdAt: 'desc' },
      include: {
        section: { include: { class: true } },
        feeInvoices: { select: { status: true, totalAmount: true, paidAmount: true } },
        attendances: { select: { status: true } },
      },
    }),
  ]);

  const totalCollected = feePayments.reduce((sum, p) => sum + toPlainNumber(p.amount), 0);
  const totalPresentToday = todayAttendances.filter((a) =>
    ['PRESENT', 'LATE', 'HALF_DAY'].includes(a.status)
  ).length;
  const todayAttendanceRate =
    todayAttendances.length > 0
      ? Number(((totalPresentToday / todayAttendances.length) * 100).toFixed(1))
      : 0;

  // Build Jan-Jun / last 6 months revenue vs expenses chart series
  const monthlyMap = new Map();
  for (let m = 0; m < 6; m += 1) {
    monthlyMap.set(m, { month: MONTH_NAMES[m], Collections: 0, Expenses: 0 });
  }
  for (const payment of feePayments) {
    const m = new Date(payment.paidAt).getUTCMonth();
    if (monthlyMap.has(m)) {
      monthlyMap.get(m).Collections += toPlainNumber(payment.amount);
    }
  }
  for (const exp of schoolExpenses) {
    const m = new Date(exp.expenseDate).getUTCMonth();
    if (monthlyMap.has(m)) {
      monthlyMap.get(m).Expenses += toPlainNumber(exp.amount);
    }
  }

  return {
    stats: {
      totalStudents: {
        label: 'Total Enrolled Students',
        value: totalStudents,
        type: 'blue',
      },
      totalTeachers: {
        label: 'Faculty & Staff Members',
        value: totalTeachers,
        type: 'green',
      },
      feeCollection: {
        label: 'Total Fee Revenue',
        value: Number(totalCollected.toFixed(2)),
        currency: '₹',
        type: 'cyan',
      },
      todayAttendance: {
        label: 'Today Attendance Rate',
        value: `${todayAttendanceRate}%`,
        numericValue: todayAttendanceRate,
        type: 'red',
      },
    },
    revenueData: Array.from(monthlyMap.values()),
    genderData: [
      { name: 'Boys', value: boysCount, color: '#38BDF8' },
      { name: 'Girls', value: girlsCount, color: '#FB7185' },
    ],
    campusCapacity: {
      enrolled: totalStudents,
      capacity: config.CAMPUS_SEAT_CAPACITY,
      occupancyPercent: Number(((totalStudents / config.CAMPUS_SEAT_CAPACITY) * 100).toFixed(1)),
    },
    recentStudents: recentStudents.map((s) => formatStudentDTO(s)),
  };
};

const getTeacherDashboard = async (user) => {
  const teacherId = user.teacherProfile?.id;
  if (!teacherId) {
    return {
      homeroom: null,
      stats: { homeroom: 'Unassigned', todayLectures: 0, presentToday: '0 / 0', pendingReviews: 0 },
      roster: [],
      routine: [],
    };
  }

  const today = parseDateOnly(new Date());
  const dayNames = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
  const todayDayEnum = dayNames[today.getUTCDay()];

  const teacher = await prisma.teacher.findUnique({
    where: { id: teacherId },
    include: {
      homeroomSection: {
        include: {
          class: true,
          students: {
            where: { status: 'ACTIVE' },
            orderBy: { rollNumber: 'asc' },
            include: {
              attendances: { where: { date: today }, take: 1 },
            },
          },
        },
      },
      routineSlots: {
        orderBy: [{ dayOfWeek: 'asc' }, { periodNumber: 'asc' }],
        include: {
          subject: { select: { name: true, code: true } },
          section: { include: { class: true } },
        },
      },
    },
  });

  const section = teacher?.homeroomSection;
  const students = section?.students || [];
  const STATUS_LABEL = {
    PRESENT: 'Present',
    ABSENT: 'Absent',
    LATE: 'Late',
    HALF_DAY: 'Half-Day',
    LEAVE: 'Leave',
  };

  const roster = students.map((st) => {
    const att = st.attendances[0];
    return {
      id: st.id,
      studentId: st.id,
      roll: st.rollNumber,
      name: `${st.firstName} ${st.lastName}`.trim(),
      status: att ? STATUS_LABEL[att.status] : 'Present',
      statusCode: att ? att.status : 'PRESENT',
    };
  });

  const presentCount = roster.filter((r) => ['PRESENT', 'LATE', 'HALF_DAY'].includes(r.statusCode)).length;
  const totalCount = roster.length;
  const presentPct = totalCount > 0 ? ((presentCount / totalCount) * 100).toFixed(1) : '0.0';

  const todayLectures = (teacher?.routineSlots || []).filter(
    (s) => s.dayOfWeek === todayDayEnum && !s.isBreak
  ).length;

  const pendingDraftExams = await prisma.exam.count({ where: { resultStatus: 'DRAFT' } });

  return {
    homeroom: section
      ? {
          id: section.id,
          classKey: `${section.class.name}-${section.name}`,
          label: `${section.class.displayName} - ${section.name}`,
        }
      : null,
    stats: {
      homeroom: section ? `${section.class.displayName}-${section.name}` : 'Unassigned',
      todayLectures,
      presentToday: `${presentCount} / ${totalCount}`,
      attendancePercent: `${presentPct}%`,
      pendingReviews: pendingDraftExams,
    },
    roster,
    routine: buildRoutineGrid(
      (teacher?.routineSlots || []).map((s) => ({
        ...s,
        label: s.subject
          ? `${s.subject.name} (${s.section.class.displayName}-${s.section.name})`
          : s.label,
        teacher: null,
      }))
    ),
  };
};

const getParentStudentDashboard = async (user) => {
  let childrenWhere = null;
  if (user.role === 'PARENT' && user.parentProfile) {
    childrenWhere = { parentId: user.parentProfile.id };
  } else if (user.role === 'STUDENT' && user.studentProfile) {
    childrenWhere = { id: user.studentProfile.id };
  }

  const children = childrenWhere
    ? await prisma.student.findMany({
        where: childrenWhere,
        orderBy: { admissionDate: 'asc' },
        include: {
          section: { include: { class: true } },
          feeInvoices: {
            orderBy: { dueDate: 'desc' },
            include: {
              student: { include: { section: { include: { class: true } } } },
              payments: { orderBy: { paidAt: 'desc' } },
            },
          },
          attendances: { select: { status: true } },
        },
      })
    : [];

  const allInvoices = children.flatMap((c) => c.feeInvoices);
  const dueFees = allInvoices.reduce((sum, inv) => {
    if (inv.status === 'PAID') return sum;
    return sum + Math.max(0, toPlainNumber(inv.totalAmount) - toPlainNumber(inv.paidAmount));
  }, 0);
  const totalExpenses = allInvoices.reduce((sum, inv) => sum + toPlainNumber(inv.totalAmount), 0);

  const [upcomingExams, resultPublished, notices] = await Promise.all([
    prisma.exam.count({ where: { status: { in: ['UPCOMING', 'ONGOING'] } } }),
    prisma.exam.count({ where: { resultStatus: { in: ['PUBLISHED', 'LOCKED'] } } }),
    prisma.notice.findMany({
      where: { audience: { in: ['ALL', 'PARENTS_STUDENTS', 'CLASS'] } },
      take: 10,
      orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
      include: { section: { include: { class: true } } },
    }),
  ]);

  return {
    children: children.map((c, idx) => formatStudentDTO(c, idx)),
    stats: {
      dueFees: {
        label: 'Due Fees',
        value: Number(dueFees.toFixed(2)),
        currency: '₹',
        type: 'red',
        icon: 'DollarOutlined',
      },
      upcomingExams: {
        label: 'Upcoming Exams',
        value: upcomingExams,
        type: 'green',
        icon: 'FormOutlined',
      },
      resultPublished: {
        label: 'Result Published',
        value: resultPublished,
        type: 'blue',
        icon: 'ReadOutlined',
      },
      totalExpenses: {
        label: 'Total Expenses',
        value: Number(totalExpenses.toFixed(2)),
        currency: '₹',
        type: 'cyan',
        icon: 'AccountBookOutlined',
      },
    },
    notices: notices.map(formatNoticeDTO),
    expenses: allInvoices.map(formatInvoiceDTO),
  };
};

module.exports = {
  getAdminDashboard,
  getTeacherDashboard,
  getParentStudentDashboard,
};
