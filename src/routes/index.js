const express = require('express');
const { prisma } = require('../config/database');
const ApiResponse = require('../utils/ApiResponse');

const authRoutes = require('../modules/auth/auth.routes');
const dashboardRoutes = require('../modules/dashboard/dashboard.routes');
const academicsRoutes = require('../modules/academics/academics.routes');
const studentRoutes = require('../modules/students/student.routes');
const teacherRoutes = require('../modules/teachers/teacher.routes');
const attendanceRoutes = require('../modules/attendance/attendance.routes');
const examRoutes = require('../modules/exams/exam.routes');
const feeRoutes = require('../modules/fees/fee.routes');
const timetableRoutes = require('../modules/timetable/timetable.routes');
const noticeRoutes = require('../modules/notices/notice.routes');
const auditRoutes = require('../modules/audit/audit.routes');

const router = express.Router();

// Health & Readiness probe (useful for Docker, K8s, load balancers)
router.get('/health', async (req, res) => {
  let dbStatus = 'connected';
  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    dbStatus = 'disconnected';
  }

  const healthy = dbStatus === 'connected';
  return ApiResponse.send(
    res,
    healthy ? 200 : 503,
    healthy ? 'School ERP API is healthy' : 'Database connectivity issue',
    {
      status: healthy ? 'ok' : 'degraded',
      database: dbStatus,
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    }
  );
});

// Mount feature modules
router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/academics', academicsRoutes);
router.use('/students', studentRoutes);
router.use('/teachers', teacherRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/exams', examRoutes);
router.use('/fees', feeRoutes);
router.use('/timetable', timetableRoutes);
router.use('/notices', noticeRoutes);
router.use('/audit-logs', auditRoutes);

module.exports = router;
