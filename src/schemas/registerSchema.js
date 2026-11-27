import { z } from 'zod'
import { passwordSchema } from './password.js'

export const registerSchema = z.object({
  name: z.string().trim().min(3, 'Name must be at least 3 characters').max(60, 'Name must be 60 characters or fewer'),
  email: z.email('Invalid email format'),
  password: passwordSchema,
})
