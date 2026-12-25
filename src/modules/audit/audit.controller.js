const auditService = require('./audit.service');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');

const listLogs = asyncHandler(async (req, res) => {
  const { items, meta } = await auditService.listAuditLogs(req.query);
  return ApiResponse.ok(res, items, 'Audit logs retrieved successfully', meta);
});

module.exports = {
  listLogs,
};
