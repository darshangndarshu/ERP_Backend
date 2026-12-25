const express = require('express');
const teacherController = require('./teacher.controller');
const authenticate = require('../../middlewares/auth.middleware');
const authorize = require('../../middlewares/authorize.middleware');
const validate = require('../../middlewares/validate.middleware');
const { ROLES } = require('../../constants/roles');
const { createTeacherSchema, updateTeacherSchema } = require('./teacher.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', authorize(ROLES.ADMIN, ROLES.TEACHER), teacherController.listTeachers);
router.get('/:id', authorize(ROLES.ADMIN, ROLES.TEACHER), teacherController.getTeacherById);
router.post(
  '/',
  authorize(ROLES.ADMIN),
  validate({ body: createTeacherSchema }),
  teacherController.createTeacher
);
router.patch(
  '/:id',
  authorize(ROLES.ADMIN),
  validate({ body: updateTeacherSchema }),
  teacherController.updateTeacher
);
router.delete('/:id', authorize(ROLES.ADMIN), teacherController.deleteTeacher);

module.exports = router;
