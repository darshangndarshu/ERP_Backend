const { z } = require('zod');

const emptyToUndefined = (val) =>
  typeof val === 'string' && val.trim() === '' ? undefined : val;

const optionalString = (schema) => z.preprocess(emptyToUndefined, schema.optional());

const createStudentSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(60),
  lastName: z.string().trim().min(1, 'Last name is required').max(60),
  rollNumber: z.string().trim().min(1, 'Roll number is required').max(20),
  gender: z.enum(['Male', 'Female', 'Other']),
  bloodGroup: optionalString(z.string().trim().max(10)),
  dateOfBirth: optionalString(z.string()),
  admissionDate: optionalString(z.string()),
  email: optionalString(z.string().trim().email('Please provide a valid student email')),
  avatarUrl: optionalString(z.string().trim()),
  parentId: optionalString(z.string().uuid('Invalid parentId')),
  parentName: z.string().trim().min(2, 'Parent name must be at least 2 characters').max(100),
  parentPhone: z.string().trim().min(6, 'Parent phone must be at least 6 characters').max(25),
  parentEmail: optionalString(z.string().trim().email('Please provide a valid parent email')),
  address: optionalString(z.string().trim().max(300)),
  medicalNotes: optionalString(z.string().trim().max(500)),
  sectionId: z.string().uuid('Valid sectionId is required'),
});

const updateStudentSchema = createStudentSchema.partial().extend({
  status: z.enum(['ACTIVE', 'INACTIVE', 'GRADUATED', 'TRANSFERRED']).optional(),
});

const promoteStudentsSchema = z.object({
  studentIds: z.array(z.string().uuid()).min(1, 'Select at least one student'),
  targetSectionId: z.string().uuid('Target sectionId is required'),
});

module.exports = {
  createStudentSchema,
  updateStudentSchema,
  promoteStudentsSchema,
};
