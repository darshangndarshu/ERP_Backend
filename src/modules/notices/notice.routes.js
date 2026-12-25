const express = require('express');
const noticeController = require('./notice.controller');
const authenticate = require('../../middlewares/auth.middleware');
const authorize = require('../../middlewares/authorize.middleware');
const validate = require('../../middlewares/validate.middleware');
const { ROLES } = require('../../constants/roles');
const { createNoticeSchema, updateNoticeSchema } = require('./notice.validation');

const router = express.Router();

router.use(authenticate);

router.get('/', noticeController.listNotices);
router.get('/:id', noticeController.getNoticeById);
router.post(
  '/',
  authorize(ROLES.ADMIN, ROLES.TEACHER),
  validate({ body: createNoticeSchema }),
  noticeController.createNotice
);
router.patch(
  '/:id',
  authorize(ROLES.ADMIN, ROLES.TEACHER),
  validate({ body: updateNoticeSchema }),
  noticeController.updateNotice
);
router.delete('/:id', authorize(ROLES.ADMIN, ROLES.TEACHER), noticeController.deleteNotice);

module.exports = router;
