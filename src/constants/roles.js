const ROLES = Object.freeze({
  ADMIN: 'ADMIN',
  TEACHER: 'TEACHER',
  PARENT: 'PARENT',
  STUDENT: 'STUDENT',
});

const ATTENDANCE_STATUS = Object.freeze({
  PRESENT: 'PRESENT',
  ABSENT: 'ABSENT',
  LATE: 'LATE',
  HALF_DAY: 'HALF_DAY',
  LEAVE: 'LEAVE',
});

const FEE_STATUS = Object.freeze({
  DUE: 'DUE',
  PARTIAL: 'PARTIAL',
  PAID: 'PAID',
  OVERDUE: 'OVERDUE',
});

const DAYS_OF_WEEK = Object.freeze([
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
]);

const NOTICE_TAG_COLORS = Object.freeze({
  URGENT: '#ff4d4f',
  NORMAL: '#1677ff',
  INFO: '#52c41a',
  HOLIDAY: '#faad14',
});

const REFRESH_TOKEN_COOKIE_NAME = 'erp_refresh_token';

module.exports = {
  ROLES,
  ATTENDANCE_STATUS,
  FEE_STATUS,
  DAYS_OF_WEEK,
  NOTICE_TAG_COLORS,
  REFRESH_TOKEN_COOKIE_NAME,
};
