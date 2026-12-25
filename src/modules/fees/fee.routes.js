const express = require('express');
const feeController = require('./fee.controller');
const authenticate = require('../../middlewares/auth.middleware');
const authorize = require('../../middlewares/authorize.middleware');
const validate = require('../../middlewares/validate.middleware');
const { ROLES } = require('../../constants/roles');
const {
  createInvoiceSchema,
  payInvoiceSchema,
  createExpenseSchema,
} = require('./fee.validation');

const router = express.Router();

router.use(authenticate);

// Institutional expenses (for Admin revenue vs expenses chart)
router.get('/expenses', authorize(ROLES.ADMIN), feeController.listExpenses);
router.post(
  '/expenses',
  authorize(ROLES.ADMIN),
  validate({ body: createExpenseSchema }),
  feeController.createExpense
);

// Summary & Receipts
router.get('/summary', authorize(ROLES.ADMIN, ROLES.PARENT, ROLES.STUDENT), feeController.getSummary);
router.get(
  '/receipts/:receiptNumber',
  authorize(ROLES.ADMIN, ROLES.PARENT, ROLES.STUDENT),
  feeController.getReceipt
);

// Fee Invoices CRUD & Payments
router.get('/', authorize(ROLES.ADMIN, ROLES.PARENT, ROLES.STUDENT), feeController.listInvoices);
router.get('/:id', authorize(ROLES.ADMIN, ROLES.PARENT, ROLES.STUDENT), feeController.getInvoiceById);
router.post(
  '/',
  authorize(ROLES.ADMIN),
  validate({ body: createInvoiceSchema }),
  feeController.createInvoice
);
router.post(
  '/:id/pay',
  authorize(ROLES.ADMIN, ROLES.PARENT, ROLES.STUDENT),
  validate({ body: payInvoiceSchema }),
  feeController.payInvoice
);

module.exports = router;
