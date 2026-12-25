const dashboardService = require('./dashboard.service');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');

const adminDashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getAdminDashboard();
  return ApiResponse.ok(res, data, 'Admin dashboard metrics fetched');
});

const teacherDashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getTeacherDashboard(req.user);
  return ApiResponse.ok(res, data, 'Teacher dashboard metrics fetched');
});

const parentDashboard = asyncHandler(async (req, res) => {
  const data = await dashboardService.getParentStudentDashboard(req.user);
  return ApiResponse.ok(res, data, 'Parent/Student dashboard metrics fetched');
});

module.exports = {
  adminDashboard,
  teacherDashboard,
  parentDashboard,
};
