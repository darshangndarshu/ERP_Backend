const studentService = require('./student.service');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');

const listStudents = asyncHandler(async (req, res) => {
  const { items, meta } = await studentService.listStudents(req.query, req.user);
  return ApiResponse.ok(res, items, 'Students fetched successfully', meta);
});

const getMyChildren = asyncHandler(async (req, res) => {
  const children = await studentService.getMyChildren(req.user);
  return ApiResponse.ok(res, children, 'Children profiles fetched successfully');
});

const getStudentById = asyncHandler(async (req, res) => {
  const student = await studentService.getStudentById(req.params.id, req.user);
  return ApiResponse.ok(res, student, 'Student profile fetched successfully');
});

const createStudent = asyncHandler(async (req, res) => {
  const student = await studentService.createStudent(req.body, req);
  return ApiResponse.created(res, student, 'Student enrolled successfully');
});

const updateStudent = asyncHandler(async (req, res) => {
  const student = await studentService.updateStudent(req.params.id, req.body, req);
  return ApiResponse.ok(res, student, 'Student record updated successfully');
});

const deleteStudent = asyncHandler(async (req, res) => {
  await studentService.deleteStudent(req.params.id, req);
  return ApiResponse.ok(res, null, 'Student record deleted successfully');
});

const promoteStudents = asyncHandler(async (req, res) => {
  const result = await studentService.promoteStudents(req.body, req);
  return ApiResponse.ok(res, result, 'Students promoted successfully');
});

module.exports = {
  listStudents,
  getMyChildren,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
  promoteStudents,
};
