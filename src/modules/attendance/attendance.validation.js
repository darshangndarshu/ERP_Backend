const { z } = require('zod');

const normalizedStatus = z
  .string()
  .transform((val) => val.trim().toUpperCase().replace('-', '_'))
  .pipe(z.enum(['PRESENT', 'ABSENT', 'LATE', 'HALF_DAY', 'LEAVE']));

const bulkAttendanceSchema = z.object({
  date: z.string().min(1, 'Date is required'),
  sectionId: z.string().uuid().optional(),
  records: z
    .array(
      z.object({
        studentId: z.string().uuid('Valid studentId is required'),
        status: normalizedStatus,
        remarks: z.string().max(250).optional().nullable(),
      })
    )
    .min(1, 'At least one attendance record is required'),
});

module.exports = {
  bulkAttendanceSchema,
};
