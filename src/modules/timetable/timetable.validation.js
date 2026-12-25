const { z } = require('zod');

const createRoutineSlotSchema = z.object({
  sectionId: z.string().uuid('Valid sectionId is required'),
  dayOfWeek: z.enum(['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY']),
  periodNumber: z.coerce.number().int().min(1).max(8),
  startTime: z.string().trim().min(4).max(10),
  endTime: z.string().trim().min(4).max(10),
  label: z.string().trim().min(1).max(100),
  isBreak: z.boolean().default(false),
  subjectId: z.string().uuid().nullable().optional(),
  teacherId: z.string().uuid().nullable().optional(),
  room: z.string().trim().max(40).optional(),
});

const updateRoutineSlotSchema = createRoutineSlotSchema.partial();

module.exports = {
  createRoutineSlotSchema,
  updateRoutineSlotSchema,
};
