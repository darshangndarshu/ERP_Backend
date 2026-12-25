const { z } = require('zod');

const normalizedPriority = z
  .string()
  .transform((val) => val.trim().toUpperCase())
  .pipe(z.enum(['NORMAL', 'URGENT', 'INFO', 'HOLIDAY']));

const createNoticeSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(150),
  content: z.string().trim().min(5, 'Notice content is required').max(2000),
  priority: normalizedPriority.default('NORMAL'),
  audience: z.enum(['ALL', 'TEACHERS', 'PARENTS_STUDENTS', 'CLASS']).default('ALL'),
  sectionId: z.string().uuid().nullable().optional(),
  isPinned: z.boolean().default(false),
});

const updateNoticeSchema = createNoticeSchema.partial();

module.exports = {
  createNoticeSchema,
  updateNoticeSchema,
};
