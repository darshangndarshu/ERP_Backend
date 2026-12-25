const teacherService = require('./teacher.service');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');

const listTeachers = asyncHandler(async (req, res) => {
  const data = await teacherService.listTeachers(req.query);
  return ApiResponse.ok(res, data, 'Faculty directory fetched successfully');
});

const getTeacherById = asyncHandler(async (req, res) => {
  const data = await teacherService.getTeacherById(req.params.id);
  return ApiResponse.ok(res, data, 'Teacher profile fetched successfully');
});

const createTeacher = asyncHandler(async (req, res) => {
  const data = await teacherService.createTeacher(req.body, req);
  return ApiResponse.created(res, data, 'Faculty member added successfully');
});

const updateTeacher = asyncHandler(async (req, res) => {
  const data = await teacherService.updateTeacher(req.params.id, req.body, req);
  return ApiResponse.ok(res, data, 'Faculty profile updated successfully');
});

const deleteTeacher = asyncHandler(async (req, res) => {
  await teacherService.deleteTeacher(req.params.id, req);
  return ApiResponse.ok(res, null, 'Faculty member removed successfully');
});

module.exports = {
  listTeachers,
  getTeacherById,
  createTeacher,
  updateTeacher,
  deleteTeacher,
};
