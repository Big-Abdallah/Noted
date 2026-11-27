import { z } from 'zod'
import { passwordSchema } from './password.js'

export const resetPasswordSchema = z.object({
  email: z.email('Invalid email format'),
  code: z.string().regex(/^\d{6}$/, 'Enter a valid 6-digit code'),
  password: passwordSchema,
  confirmPassword: z.string().min(1, 'Please confirm your password'),
}).strict().refine((values) => values.password === values.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
})
