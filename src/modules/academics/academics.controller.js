const academicsService = require('./academics.service');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');

const listClasses = asyncHandler(async (req, res) => {
  const data = await academicsService.listClasses(req.query);
  return ApiResponse.ok(res, data, 'Classes and sections fetched');
});

const createClass = asyncHandler(async (req, res) => {
  const data = await academicsService.createClass(req.body, req);
  return ApiResponse.created(res, data, 'Class created successfully');
});

const createSection = asyncHandler(async (req, res) => {
  const data = await academicsService.createSection(req.body, req);
  return ApiResponse.created(res, data, 'Section created successfully');
});

const updateSection = asyncHandler(async (req, res) => {
  const data = await academicsService.updateSection(req.params.id, req.body, req);
  return ApiResponse.ok(res, data, 'Section updated successfully');
});

const listSubjects = asyncHandler(async (req, res) => {
  const data = await academicsService.listSubjects();
  return ApiResponse.ok(res, data, 'Subjects fetched');
});

const createSubject = asyncHandler(async (req, res) => {
  const data = await academicsService.createSubject(req.body, req);
  return ApiResponse.created(res, data, 'Subject created successfully');
});

const updateSubject = asyncHandler(async (req, res) => {
  const data = await academicsService.updateSubject(req.params.id, req.body, req);
  return ApiResponse.ok(res, data, 'Subject updated successfully');
});

const deleteSubject = asyncHandler(async (req, res) => {
  await academicsService.deleteSubject(req.params.id, req);
  return ApiResponse.ok(res, null, 'Subject deleted successfully');
});

module.exports = {
  listClasses,
  createClass,
  createSection,
  updateSection,
  listSubjects,
  createSubject,
  updateSubject,
  deleteSubject,
};
