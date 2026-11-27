import { z } from 'zod'

export const deleteAccountSchema = z.union([
  z.object({
    password: z.string().min(1, 'Password is required').max(128),
  }).strict(),
  z.object({
    confirmation: z.string().refine((value) => value === 'DELETE', {
      message: 'Type DELETE to confirm account deletion.',
    }),
  }).strict(),
])
