const { z } = require('zod');

const createExamSchema = z.object({
  name: z.string().trim().min(3).max(120),
  examType: z.enum(['UNIT_TEST', 'MID_TERM', 'PRE_BOARD', 'ANNUAL']).default('UNIT_TEST'),
  academicYear: z.string().trim().min(4).max(20).optional(),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  participatingLabel: z.string().trim().max(100).default('All Classes (1-10)'),
  status: z.enum(['UPCOMING', 'ONGOING', 'COMPLETED']).default('UPCOMING'),
  classIds: z.array(z.string().uuid()).optional(),
});

const updateExamSchema = z.object({
  name: z.string().trim().min(3).max(120).optional(),
  examType: z.enum(['UNIT_TEST', 'MID_TERM', 'PRE_BOARD', 'ANNUAL']).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  participatingLabel: z.string().trim().max(100).optional(),
  status: z.enum(['UPCOMING', 'ONGOING', 'COMPLETED']).optional(),
});

const bulkMarksSchema = z.object({
  marks: z
    .array(
      z.object({
        studentId: z.string().uuid('Valid studentId is required'),
        subjectId: z.string().uuid('Valid subjectId is required'),
        maxMarks: z.coerce.number().int().positive().max(500).default(100),
        marksObtained: z.coerce.number().min(0),
        remarks: z.string().max(200).optional().nullable(),
      })
    )
    .min(1, 'At least one mark entry is required'),
});

module.exports = {
  createExamSchema,
  updateExamSchema,
  bulkMarksSchema,
};
