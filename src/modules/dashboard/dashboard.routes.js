const express = require('express');
const dashboardController = require('./dashboard.controller');
const authenticate = require('../../middlewares/auth.middleware');
const authorize = require('../../middlewares/authorize.middleware');
const { ROLES } = require('../../constants/roles');

const router = express.Router();

router.use(authenticate);

router.get('/admin', authorize(ROLES.ADMIN), dashboardController.adminDashboard);
router.get('/teacher', authorize(ROLES.TEACHER, ROLES.ADMIN), dashboardController.teacherDashboard);
router.get(
  '/parent',
  authorize(ROLES.PARENT, ROLES.STUDENT, ROLES.ADMIN),
  dashboardController.parentDashboard
);

module.exports = router;
