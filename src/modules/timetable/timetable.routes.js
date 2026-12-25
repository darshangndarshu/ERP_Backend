const express = require('express');
const timetableController = require('./timetable.controller');
const authenticate = require('../../middlewares/auth.middleware');
const authorize = require('../../middlewares/authorize.middleware');
const validate = require('../../middlewares/validate.middleware');
const { ROLES } = require('../../constants/roles');
const {
  createRoutineSlotSchema,
  updateRoutineSlotSchema,
} = require('./timetable.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', timetableController.getTimetable);
router.get('/teacher/:teacherId', authorize(ROLES.ADMIN, ROLES.TEACHER), timetableController.getTeacherRoutine);
router.post(
  '/',
  authorize(ROLES.ADMIN),
  validate({ body: createRoutineSlotSchema }),
  timetableController.createSlot
);
router.patch(
  '/:id',
  authorize(ROLES.ADMIN),
  validate({ body: updateRoutineSlotSchema }),
  timetableController.updateSlot
);
router.delete('/:id', authorize(ROLES.ADMIN), timetableController.deleteSlot);

module.exports = router;
