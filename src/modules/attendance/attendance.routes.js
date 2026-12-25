const express = require('express');
const attendanceController = require('./attendance.controller');
const authenticate = require('../../middlewares/auth.middleware');
const authorize = require('../../middlewares/authorize.middleware');
const validate = require('../../middlewares/validate.middleware');
const { ROLES } = require('../../constants/roles');
const { bulkAttendanceSchema } = require('./attendance.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize(ROLES.ADMIN, ROLES.TEACHER), attendanceController.getRegister);
router.post(
  '/bulk',
  authorize(ROLES.ADMIN, ROLES.TEACHER),
  validate({ body: bulkAttendanceSchema }),
  attendanceController.saveBulk
);
router.get('/alerts', authorize(ROLES.ADMIN, ROLES.TEACHER), attendanceController.getAlerts);
router.get('/student/:studentId', attendanceController.getStudentSummary);

module.exports = router;
