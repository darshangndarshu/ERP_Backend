const express = require('express');
const auditController = require('./audit.controller');
const authenticate = require('../../middlewares/auth.middleware');
const authorize = require('../../middlewares/authorize.middleware');
const { ROLES } = require('../../constants/roles');

const router = express.Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', auditController.listLogs);

module.exports = router;
