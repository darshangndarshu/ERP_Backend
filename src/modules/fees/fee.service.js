const { prisma } = require('../../config/database');
const config = require('../../config/env');
const ApiError = require('../../utils/ApiError');
const { parsePagination, buildPaginationMeta } = require('../../utils/pagination');
const { formatCurrencyINR, formatShortDate, toPlainNumber } = require('../../utils/formatters');
const { ROLES, FEE_STATUS } = require('../../constants/roles');
const { logAudit } = require('../audit/audit.service');

const formatInvoiceDTO = (inv) => {
  const totalAmount = toPlainNumber(inv.totalAmount);
  const paidAmount = toPlainNumber(inv.paidAmount);
  const balanceAmount = Math.max(0, totalAmount - paidAmount);

  const statusLabel = {
    PAID: 'Paid',
    DUE: 'Due',
    PARTIAL: 'Partial',
    OVERDUE: 'Overdue',
  }[inv.status];

  return {
    key: inv.id,
    id: inv.id,
    idNo: inv.invoiceNumber,
    invoiceNumber: inv.invoiceNumber,
    expenseType: inv.feeType,
    feeType: inv.feeType,
    description: inv.description || '',
    amount: formatCurrencyINR(totalAmount),
    totalAmount,
    paidAmount,
    balanceAmount,
    status: statusLabel,
    rawStatus: inv.status,
    email: inv.student?.parentEmail || inv.student?.email || '',
    date: formatShortDate(inv.dueDate),
    dueDate: inv.dueDate.toISOString().slice(0, 10),
    paidAt: inv.paidAt,
    paymentMethod: inv.paymentMethod,
    studentId: inv.studentId,
    studentName: inv.student
      ? `${inv.student.firstName} ${inv.student.lastName}`.trim()
      : '',
    class: inv.student?.section
      ? `${inv.student.section.class.displayName} - ${inv.student.section.name}`
      : '',
    payments: inv.payments
      ? inv.payments.map((p) => ({
          id: p.id,
          receiptNumber: p.receiptNumber,
          amount: toPlainNumber(p.amount),
          paymentMethod: p.paymentMethod,
          transactionRef: p.transactionRef,
          paidAt: p.paidAt,
        }))
      : undefined,
  };
};

const generateInvoiceNumber = async () => {
  const count = await prisma.feeInvoice.count();
  const num = 3055 + count;
  const candidate = `# ${num}`;
  const exists = await prisma.feeInvoice.findUnique({ where: { invoiceNumber: candidate } });
  if (!exists) return candidate;
  return `# ${Date.now().toString().slice(-6)}`;
};

const generateReceiptNumber = async () => {
  const year = new Date().getFullYear();
  const count = await prisma.feePayment.count();
  const candidate = `RCPT-${year}-${String(count + 1).padStart(5, '0')}`;
  const exists = await prisma.feePayment.findUnique({ where: { receiptNumber: candidate } });
  if (!exists) return candidate;
  return `RCPT-${year}-${Date.now().toString().slice(-5)}`;
};

const getFeesSummary = async (user) => {
  const where = {};
  if (user.role === ROLES.PARENT) {
    if (!user.parentProfile) {
      return { totalCollected: 0, totalDue: 0, clearedInvoices: 0, pendingInvoices: 0 };
    }
    where.student = { parentId: user.parentProfile.id };
  } else if (user.role === ROLES.STUDENT) {
    if (!user.studentProfile) {
      return { totalCollected: 0, totalDue: 0, clearedInvoices: 0, pendingInvoices: 0 };
    }
    where.studentId = user.studentProfile.id;
  }

  const invoices = await prisma.feeInvoice.findMany({ where });

  let totalCollected = 0;
  let totalDue = 0;
  let clearedInvoices = 0;
  let pendingInvoices = 0;

  for (const inv of invoices) {
    const total = toPlainNumber(inv.totalAmount);
    const paid = toPlainNumber(inv.paidAmount);
    totalCollected += paid;

    if (inv.status === FEE_STATUS.PAID) {
      clearedInvoices += 1;
    } else {
      pendingInvoices += 1;
      totalDue += Math.max(0, total - paid);
    }
  }

  return {
    totalCollected: Number(totalCollected.toFixed(2)),
    totalDue: Number(totalDue.toFixed(2)),
    clearedInvoices,
    pendingInvoices,
    totalInvoices: invoices.length,
  };
};

const listInvoices = async (query, user) => {
  const { page, limit, skip } = parsePagination(query, 20);
  const where = {};

  // Role-based scoping
  if (user.role === ROLES.PARENT) {
    if (!user.parentProfile) {
      return { items: [], meta: buildPaginationMeta({ total: 0, page, limit }) };
    }
    where.student = { parentId: user.parentProfile.id };
  } else if (user.role === ROLES.STUDENT) {
    if (!user.studentProfile) {
      return { items: [], meta: buildPaginationMeta({ total: 0, page, limit }) };
    }
    where.studentId = user.studentProfile.id;
  }

  if (query.studentId) where.studentId = query.studentId;
  if (query.status) where.status = query.status.toUpperCase();

  if (query.search && query.search.trim()) {
    const q = query.search.trim();
    where.OR = [
      { invoiceNumber: { contains: q, mode: 'insensitive' } },
      { feeType: { contains: q, mode: 'insensitive' } },
      { student: { firstName: { contains: q, mode: 'insensitive' } } },
      { student: { lastName: { contains: q, mode: 'insensitive' } } },
    ];
  }

  if (query.date && query.date.trim()) {
    const parsedDate = new Date(query.date.trim());
    if (!Number.isNaN(parsedDate.getTime())) {
      where.dueDate = parsedDate;
    }
  }

  const [invoices, total] = await Promise.all([
    prisma.feeInvoice.findMany({
      where,
      skip,
      take: limit,
      orderBy: [{ status: 'asc' }, { dueDate: 'desc' }],
      include: {
        student: {
          include: {
            section: { include: { class: true } },
          },
        },
        payments: { orderBy: { paidAt: 'desc' } },
      },
    }),
    prisma.feeInvoice.count({ where }),
  ]);

  return {
    items: invoices.map(formatInvoiceDTO),
    meta: buildPaginationMeta({ total, page, limit }),
  };
};

const getInvoiceById = async (id, user) => {
  const invoice = await prisma.feeInvoice.findUnique({
    where: { id },
    include: {
      student: { include: { section: { include: { class: true } } } },
      payments: { orderBy: { paidAt: 'desc' } },
    },
  });

  if (!invoice) throw ApiError.notFound('Fee invoice not found');

  if (user.role === ROLES.PARENT && invoice.student.parentId !== user.parentProfile?.id) {
    throw ApiError.forbidden('You can only view invoices for your own children');
  }
  if (user.role === ROLES.STUDENT && invoice.studentId !== user.studentProfile?.id) {
    throw ApiError.forbidden('You can only view your own fee invoices');
  }

  return formatInvoiceDTO(invoice);
};

const createInvoice = async (payload, req) => {
  const student = await prisma.student.findUnique({ where: { id: payload.studentId } });
  if (!student) throw ApiError.notFound('Student not found');

  const invoiceNumber = await generateInvoiceNumber();

  const created = await prisma.feeInvoice.create({
    data: {
      invoiceNumber,
      studentId: payload.studentId,
      feeType: payload.feeType,
      description: payload.description || null,
      totalAmount: payload.totalAmount,
      paidAmount: 0,
      dueDate: new Date(payload.dueDate),
      status: FEE_STATUS.DUE,
      academicYear: payload.academicYear || config.SCHOOL_ACADEMIC_YEAR,
    },
    include: {
      student: { include: { section: { include: { class: true } } } },
      payments: true,
    },
  });

  await logAudit({
    req,
    action: 'CREATE',
    entity: 'FeeInvoice',
    entityId: created.id,
    afterState: { invoiceNumber: created.invoiceNumber, totalAmount: payload.totalAmount, studentId: payload.studentId },
  });

  return formatInvoiceDTO(created);
};

const payInvoice = async (id, payload, req) => {
  const invoice = await prisma.feeInvoice.findUnique({
    where: { id },
    include: { student: true },
  });

  if (!invoice) throw ApiError.notFound('Fee invoice not found');

  // Ownership check for parents/students
  if (req.user.role === ROLES.PARENT && invoice.student.parentId !== req.user.parentProfile?.id) {
    throw ApiError.forbidden('You can only settle invoices belonging to your children');
  }
  if (req.user.role === ROLES.STUDENT && invoice.studentId !== req.user.studentProfile?.id) {
    throw ApiError.forbidden('You can only settle your own fee invoices');
  }

  if (invoice.status === FEE_STATUS.PAID) {
    throw ApiError.conflict(`Invoice ${invoice.invoiceNumber} is already settled`);
  }

  const totalAmount = toPlainNumber(invoice.totalAmount);
  const alreadyPaid = toPlainNumber(invoice.paidAmount);
  const remaining = Number((totalAmount - alreadyPaid).toFixed(2));
  const paymentAmount = payload.amount !== undefined ? Number(payload.amount) : remaining;

  if (paymentAmount <= 0 || paymentAmount > remaining) {
    throw ApiError.badRequest(
      `Invalid payment amount. Remaining balance is ₹${remaining.toFixed(2)}`
    );
  }

  const receiptNumber = await generateReceiptNumber();
  const newPaidTotal = Number((alreadyPaid + paymentAmount).toFixed(2));
  const newStatus = newPaidTotal >= totalAmount ? FEE_STATUS.PAID : FEE_STATUS.PARTIAL;
  const now = new Date();
  const transactionRef = payload.transactionRef || `TXN-${Date.now()}`;

  const result = await prisma.$transaction(async (tx) => {
    const payment = await tx.feePayment.create({
      data: {
        receiptNumber,
        invoiceId: invoice.id,
        studentId: invoice.studentId,
        amount: paymentAmount,
        paymentMethod: payload.paymentMethod,
        transactionRef,
        paidAt: now,
        recordedById: req.user.id,
      },
    });

    const updatedInvoice = await tx.feeInvoice.update({
      where: { id: invoice.id },
      data: {
        paidAmount: newPaidTotal,
        status: newStatus,
        paymentMethod: payload.paymentMethod,
        paidAt: newStatus === FEE_STATUS.PAID ? now : invoice.paidAt,
      },
      include: {
        student: { include: { section: { include: { class: true } } } },
        payments: { orderBy: { paidAt: 'desc' } },
      },
    });

    return { payment, updatedInvoice };
  });

  await logAudit({
    req,
    action: 'PAYMENT',
    entity: 'FeeInvoice',
    entityId: invoice.id,
    beforeState: { status: invoice.status, paidAmount: alreadyPaid },
    afterState: { status: newStatus, paidAmount: newPaidTotal, receiptNumber, paymentAmount },
  });

  return {
    invoice: formatInvoiceDTO(result.updatedInvoice),
    receipt: {
      receiptNumber: result.payment.receiptNumber,
      invoiceNumber: invoice.invoiceNumber,
      studentName: `${invoice.student.firstName} ${invoice.student.lastName}`.trim(),
      feeType: invoice.feeType,
      amountPaid: paymentAmount,
      paymentMethod: payload.paymentMethod,
      transactionRef,
      paidAt: result.payment.paidAt,
      schoolName: config.SCHOOL_NAME,
    },
  };
};

const getReceiptByNumber = async (receiptNumber, user) => {
  const payment = await prisma.feePayment.findUnique({
    where: { receiptNumber },
    include: {
      invoice: true,
      student: { include: { section: { include: { class: true } } } },
    },
  });

  if (!payment) throw ApiError.notFound('Receipt not found');

  if (user.role === ROLES.PARENT && payment.student.parentId !== user.parentProfile?.id) {
    throw ApiError.forbidden('You do not have access to this receipt');
  }
  if (user.role === ROLES.STUDENT && payment.studentId !== user.studentProfile?.id) {
    throw ApiError.forbidden('You do not have access to this receipt');
  }

  return {
    schoolName: config.SCHOOL_NAME,
    receiptNumber: payment.receiptNumber,
    invoiceNumber: payment.invoice.invoiceNumber,
    feeType: payment.invoice.feeType,
    studentName: `${payment.student.firstName} ${payment.student.lastName}`.trim(),
    admissionId: payment.student.admissionId,
    class: `${payment.student.section.class.displayName} - ${payment.student.section.name}`,
    amountPaid: toPlainNumber(payment.amount),
    paymentMethod: payment.paymentMethod,
    transactionRef: payment.transactionRef,
    paidAt: payment.paidAt,
  };
};

const listSchoolExpenses = async () => {
  const items = await prisma.schoolExpense.findMany({
    orderBy: { expenseDate: 'desc' },
  });
  return items.map((e) => ({
    ...e,
    amount: toPlainNumber(e.amount),
    expenseDate: e.expenseDate.toISOString().slice(0, 10),
  }));
};

const createSchoolExpense = async (payload, req) => {
  const created = await prisma.schoolExpense.create({
    data: {
      category: payload.category,
      title: payload.title,
      amount: payload.amount,
      expenseDate: new Date(payload.expenseDate),
      vendor: payload.vendor || null,
      notes: payload.notes || null,
      recordedById: req.user.id,
    },
  });

  await logAudit({
    req,
    action: 'CREATE',
    entity: 'SchoolExpense',
    entityId: created.id,
    afterState: { category: created.category, title: created.title, amount: payload.amount },
  });

  return { ...created, amount: toPlainNumber(created.amount) };
};

module.exports = {
  formatInvoiceDTO,
  getFeesSummary,
  listInvoices,
  getInvoiceById,
  createInvoice,
  payInvoice,
  getReceiptByNumber,
  listSchoolExpenses,
  createSchoolExpense,
};
