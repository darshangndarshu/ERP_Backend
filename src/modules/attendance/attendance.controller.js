const attendanceService = require('./attendance.service');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');

const getRegister = asyncHandler(async (req, res) => {
  const data = await attendanceService.getAttendanceRegister(req.query);
  return ApiResponse.ok(res, data, 'Attendance register fetched successfully');
});

const saveBulk = asyncHandler(async (req, res) => {
  const data = await attendanceService.saveBulkAttendance(req.body, req);
  return ApiResponse.ok(res, data, 'Attendance register saved successfully');
});

const getStudentSummary = asyncHandler(async (req, res) => {
  const data = await attendanceService.getStudentAttendanceSummary(req.params.studentId, req.user);
  return ApiResponse.ok(res, data, 'Student attendance summary fetched');
});

const getAlerts = asyncHandler(async (req, res) => {
  const data = await attendanceService.getLowAttendanceAlerts();
  return ApiResponse.ok(res, data, 'Low attendance alerts retrieved');
});

module.exports = {
  getRegister,
  saveBulk,
  getStudentSummary,
  getAlerts,
};
