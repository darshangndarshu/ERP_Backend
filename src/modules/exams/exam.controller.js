const examService = require('./exam.service');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');

const listExams = asyncHandler(async (req, res) => {
  const data = await examService.listExams(req.query);
  return ApiResponse.ok(res, data, 'Examinations fetched successfully');
});

const createExam = asyncHandler(async (req, res) => {
  const data = await examService.createExam(req.body, req);
  return ApiResponse.created(res, data, 'Examination scheduled successfully');
});

const updateExam = asyncHandler(async (req, res) => {
  const data = await examService.updateExam(req.params.id, req.body, req);
  return ApiResponse.ok(res, data, 'Examination updated successfully');
});

const publishResults = asyncHandler(async (req, res) => {
  const data = await examService.publishExamResults(req.params.id, req);
  return ApiResponse.ok(res, data, 'Examination results published successfully');
});

const saveMarks = asyncHandler(async (req, res) => {
  const data = await examService.saveBulkMarks(req.params.id, req.body, req);
  return ApiResponse.ok(res, data, 'Marks saved successfully');
});

const getMarks = asyncHandler(async (req, res) => {
  const data = await examService.getExamMarks(req.params.id, req.query);
  return ApiResponse.ok(res, data, 'Examination marks fetched');
});

const getReportCard = asyncHandler(async (req, res) => {
  const data = await examService.getReportCard(
    req.params.examId,
    req.params.studentId,
    req.user
  );
  return ApiResponse.ok(res, data, 'Report card generated successfully');
});

module.exports = {
  listExams,
  createExam,
  updateExam,
  publishResults,
  saveMarks,
  getMarks,
  getReportCard,
};
