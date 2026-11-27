import { z } from 'zod'

export function normalizeTag(tag) {
  return tag.trim().toLowerCase().replace(/\s+/g, ' ')
}

const tagSchema = z.string()
  .transform(normalizeTag)
  .pipe(z.string().min(1, 'Each tag must be between 1 and 24 characters.')
    .max(24, 'Each tag must be between 1 and 24 characters.'))

export const noteSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(140, 'Title must be 140 characters or fewer'),
  content: z.string().max(20_000, 'Note content must be 20,000 characters or fewer'),
  pinned: z.boolean(),
  color: z.enum(['default', 'sage', 'sand', 'mist', 'lilac']),
  tags: z.array(tagSchema)
    .max(10, 'A note can have no more than 10 tags.')
    .superRefine((tags, context) => {
      const seen = new Set()
      tags.forEach((tag, index) => {
        if (seen.has(tag)) {
          context.addIssue({
            code: 'custom',
            path: [index],
            message: 'Tags must not contain duplicates.',
          })
        }
        seen.add(tag)
      })
    }),
})
