const express = require('express');
const academicsController = require('./academics.controller');
const authenticate = require('../../middlewares/auth.middleware');
const authorize = require('../../middlewares/authorize.middleware');
const validate = require('../../middlewares/validate.middleware');
const { ROLES } = require('../../constants/roles');
const {
  createClassSchema,
  createSectionSchema,
  updateSectionSchema,
  createSubjectSchema,
  updateSubjectSchema,
} = require('./academics.validation');

const router = express.Router();

router.use(authenticate);

// Classes & Sections
router.get('/classes', academicsController.listClasses);
router.post(
  '/classes',
  authorize(ROLES.ADMIN),
  validate({ body: createClassSchema }),
  academicsController.createClass
);
router.post(
  '/sections',
  authorize(ROLES.ADMIN),
  validate({ body: createSectionSchema }),
  academicsController.createSection
);
router.patch(
  '/sections/:id',
  authorize(ROLES.ADMIN),
  validate({ body: updateSectionSchema }),
  academicsController.updateSection
);

// Subjects
router.get('/subjects', academicsController.listSubjects);
router.post(
  '/subjects',
  authorize(ROLES.ADMIN),
  validate({ body: createSubjectSchema }),
  academicsController.createSubject
);
router.patch(
  '/subjects/:id',
  authorize(ROLES.ADMIN),
  validate({ body: updateSubjectSchema }),
  academicsController.updateSubject
);
router.delete('/subjects/:id', authorize(ROLES.ADMIN), academicsController.deleteSubject);

module.exports = router;
