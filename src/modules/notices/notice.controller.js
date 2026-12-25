const noticeService = require('./notice.service');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');

const listNotices = asyncHandler(async (req, res) => {
  const data = await noticeService.listNotices(req.query, req.user);
  return ApiResponse.ok(res, data, 'Notices fetched successfully');
});

const getNoticeById = asyncHandler(async (req, res) => {
  const data = await noticeService.getNoticeById(req.params.id);
  return ApiResponse.ok(res, data, 'Notice fetched successfully');
});

const createNotice = asyncHandler(async (req, res) => {
  const data = await noticeService.createNotice(req.body, req);
  return ApiResponse.created(res, data, 'New institutional circular published successfully!');
});

const updateNotice = asyncHandler(async (req, res) => {
  const data = await noticeService.updateNotice(req.params.id, req.body, req);
  return ApiResponse.ok(res, data, 'Notice updated successfully');
});

const deleteNotice = asyncHandler(async (req, res) => {
  await noticeService.deleteNotice(req.params.id, req);
  return ApiResponse.ok(res, null, 'Notice deleted successfully');
});

module.exports = {
  listNotices,
  getNoticeById,
  createNotice,
  updateNotice,
  deleteNotice,
};
