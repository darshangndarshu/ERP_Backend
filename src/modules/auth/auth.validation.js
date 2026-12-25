const { z } = require('zod');

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Email or ID is required').optional(),
  email: z.string().trim().email('Invalid email format').optional(),
  password: z.string().min(1, 'Password is required'),
}).refine((data) => Boolean(data.identifier || data.email), {
  message: 'Please provide an email or institutional ID',
  path: ['identifier'],
});

const registerUserSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  loginId: z.string().trim().min(3).max(40).optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  displayName: z.string().trim().min(2).max(100),
  role: z.enum(['ADMIN', 'TEACHER', 'PARENT', 'STUDENT']),
  avatarUrl: z.string().trim().optional(),
});

const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1).optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters')
    .regex(/[A-Z]/, 'New password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'New password must contain at least one number'),
});

module.exports = {
  loginSchema,
  registerUserSchema,
  refreshTokenSchema,
  changePasswordSchema,
};
