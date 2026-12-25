const { z } = require('zod');

const createInvoiceSchema = z.object({
  studentId: z.string().uuid('Valid studentId is required'),
  feeType: z.string().trim().min(2).max(120),
  description: z.string().trim().max(300).optional(),
  totalAmount: z.coerce.number().positive('Amount must be greater than zero'),
  dueDate: z.string().min(1, 'Due date is required'),
  academicYear: z.string().trim().max(20).optional(),
});

const payInvoiceSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be positive').optional(),
  paymentMethod: z.enum(['UPI', 'CARD', 'BANK_TRANSFER', 'CASH', 'CHEQUE']).default('UPI'),
  transactionRef: z.string().trim().max(120).optional(),
});

const createExpenseSchema = z.object({
  category: z.string().trim().min(2).max(80),
  title: z.string().trim().min(2).max(150),
  amount: z.coerce.number().positive('Amount must be positive'),
  expenseDate: z.string().min(1, 'Expense date is required'),
  vendor: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(300).optional(),
});

module.exports = {
  createInvoiceSchema,
  payInvoiceSchema,
  createExpenseSchema,
};
