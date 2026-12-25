const { z } = require('zod');

const createClassSchema = z.object({
  name: z.string().trim().min(1).max(20),
  displayName: z.string().trim().min(1).max(50).optional(),
  academicYear: z.string().trim().min(4).max(20).optional(),
  capacity: z.coerce.number().int().positive().max(1000).optional(),
});

const createSectionSchema = z.object({
  name: z.string().trim().min(1).max(10),
  classId: z.string().uuid('Valid classId is required'),
  homeroomTeacherId: z.string().uuid().nullable().optional(),
  capacity: z.coerce.number().int().positive().max(200).optional(),
});

const updateSectionSchema = z.object({
  name: z.string().trim().min(1).max(10).optional(),
  homeroomTeacherId: z.string().uuid().nullable().optional(),
  capacity: z.coerce.number().int().positive().max(200).optional(),
});

const createSubjectSchema = z.object({
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(100),
  department: z.string().trim().max(80).optional(),
  maxMarks: z.coerce.number().int().positive().max(500).default(100),
  teacherId: z.string().uuid().nullable().optional(),
});

const updateSubjectSchema = createSubjectSchema.partial();

module.exports = {
  createClassSchema,
  createSectionSchema,
  updateSectionSchema,
  createSubjectSchema,
  updateSubjectSchema,
};
