const timetableService = require('./timetable.service');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');

const getTimetable = asyncHandler(async (req, res) => {
  const data = await timetableService.getTimetable(req.query);
  return ApiResponse.ok(res, data, 'Timetable fetched successfully');
});

const getTeacherRoutine = asyncHandler(async (req, res) => {
  const data = await timetableService.getTeacherRoutine(req.params.teacherId);
  return ApiResponse.ok(res, data, 'Teacher routine fetched successfully');
});

const createSlot = asyncHandler(async (req, res) => {
  const data = await timetableService.createSlot(req.body, req);
  return ApiResponse.created(res, data, 'Timetable slot created successfully');
});

const updateSlot = asyncHandler(async (req, res) => {
  const data = await timetableService.updateSlot(req.params.id, req.body, req);
  return ApiResponse.ok(res, data, 'Timetable slot updated successfully');
});

const deleteSlot = asyncHandler(async (req, res) => {
  await timetableService.deleteSlot(req.params.id, req);
  return ApiResponse.ok(res, null, 'Timetable slot removed successfully');
});

module.exports = {
  getTimetable,
  getTeacherRoutine,
  createSlot,
  updateSlot,
  deleteSlot,
};
