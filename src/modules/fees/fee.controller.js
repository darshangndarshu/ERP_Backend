const feeService = require('./fee.service');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');

const getSummary = asyncHandler(async (req, res) => {
  const data = await feeService.getFeesSummary(req.user);
  return ApiResponse.ok(res, data, 'Fee summary fetched successfully');
});

const listInvoices = asyncHandler(async (req, res) => {
  const { items, meta } = await feeService.listInvoices(req.query, req.user);
  return ApiResponse.ok(res, items, 'Fee invoices fetched successfully', meta);
});

const getInvoiceById = asyncHandler(async (req, res) => {
  const data = await feeService.getInvoiceById(req.params.id, req.user);
  return ApiResponse.ok(res, data, 'Fee invoice fetched successfully');
});

const createInvoice = asyncHandler(async (req, res) => {
  const data = await feeService.createInvoice(req.body, req);
  return ApiResponse.created(res, data, 'Fee invoice generated successfully');
});

const payInvoice = asyncHandler(async (req, res) => {
  const data = await feeService.payInvoice(req.params.id, req.body, req);
  return ApiResponse.ok(res, data, 'Payment successful! Receipt generated.');
});

const getReceipt = asyncHandler(async (req, res) => {
  const data = await feeService.getReceiptByNumber(req.params.receiptNumber, req.user);
  return ApiResponse.ok(res, data, 'Fee receipt fetched successfully');
});

const listExpenses = asyncHandler(async (req, res) => {
  const data = await feeService.listSchoolExpenses();
  return ApiResponse.ok(res, data, 'School expenses fetched successfully');
});

const createExpense = asyncHandler(async (req, res) => {
  const data = await feeService.createSchoolExpense(req.body, req);
  return ApiResponse.created(res, data, 'School expense recorded successfully');
});

module.exports = {
  getSummary,
  listInvoices,
  getInvoiceById,
  createInvoice,
  payInvoice,
  getReceipt,
  listExpenses,
  createExpense,
};
