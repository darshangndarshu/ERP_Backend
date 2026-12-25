const { z } = require('zod');

const createTeacherSchema = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  gender: z.enum(['Male', 'Female', 'Other']),
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(8).default('Teacher@123'),
  phone: z.string().trim().min(6).max(25),
  subjectSpecialty: z.string().trim().min(2).max(100),
  qualification: z.string().trim().min(2).max(150),
  joiningDate: z.string().optional(),
  avatarUrl: z.string().trim().optional(),
  homeroomSectionId: z.string().uuid().nullable().optional(),
});

const updateTeacherSchema = z.object({
  firstName: z.string().trim().min(1).max(60).optional(),
  lastName: z.string().trim().min(1).max(60).optional(),
  gender: z.enum(['Male', 'Female', 'Other']).optional(),
  phone: z.string().trim().min(6).max(25).optional(),
  subjectSpecialty: z.string().trim().min(2).max(100).optional(),
  qualification: z.string().trim().min(2).max(150).optional(),
  joiningDate: z.string().optional(),
  avatarUrl: z.string().trim().optional(),
  homeroomSectionId: z.string().uuid().nullable().optional(),
});

module.exports = {
  createTeacherSchema,
  updateTeacherSchema,
};
