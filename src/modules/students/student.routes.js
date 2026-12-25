const express = require('express');
const studentController = require('./student.controller');
const authenticate = require('../../middlewares/auth.middleware');
const authorize = require('../../middlewares/authorize.middleware');
const validate = require('../../middlewares/validate.middleware');
const { ROLES } = require('../../constants/roles');
const {
  createStudentSchema,
  updateStudentSchema,
  promoteStudentsSchema,
} = require('./student.validation');

const router = express.Router();

router.use(authenticate);

router.get('/my-children', authorize(ROLES.PARENT, ROLES.STUDENT), studentController.getMyChildren);
router.post(
  '/promote',
  authorize(ROLES.ADMIN),
  validate({ body: promoteStudentsSchema }),
  studentController.promoteStudents
);

router.get('/', studentController.listStudents);
router.get('/:id', studentController.getStudentById);
router.post(
  '/',
  authorize(ROLES.ADMIN),
  validate({ body: createStudentSchema }),
  studentController.createStudent
);
router.patch(
  '/:id',
  authorize(ROLES.ADMIN),
  validate({ body: updateStudentSchema }),
  studentController.updateStudent
);
router.delete('/:id', authorize(ROLES.ADMIN), studentController.deleteStudent);

module.exports = router;
