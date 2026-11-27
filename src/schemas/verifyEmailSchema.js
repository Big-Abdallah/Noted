import { z } from 'zod'

export const verifyEmailSchema = z.object({
  email: z.email('Invalid email format'),
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code'),
})
