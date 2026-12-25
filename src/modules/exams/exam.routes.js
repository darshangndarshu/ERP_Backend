const express = require('express');
const examController = require('./exam.controller');
const authenticate = require('../../middlewares/auth.middleware');
const authorize = require('../../middlewares/authorize.middleware');
const validate = require('../../middlewares/validate.middleware');
const { ROLES } = require('../../constants/roles');
const { createExamSchema, updateExamSchema, bulkMarksSchema } = require('./exam.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', examController.listExams);
router.post(
  '/',
  authorize(ROLES.ADMIN),
  validate({ body: createExamSchema }),
  examController.createExam
);
router.patch(
  '/:id',
  authorize(ROLES.ADMIN),
  validate({ body: updateExamSchema }),
  examController.updateExam
);
router.patch('/:id/publish', authorize(ROLES.ADMIN), examController.publishResults);

router.get('/:id/marks', authorize(ROLES.ADMIN, ROLES.TEACHER), examController.getMarks);
router.post(
  '/:id/marks',
  authorize(ROLES.ADMIN, ROLES.TEACHER),
  validate({ body: bulkMarksSchema }),
  examController.saveMarks
);

router.get('/:examId/report-card/:studentId', examController.getReportCard);

module.exports = router;
