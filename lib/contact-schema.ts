import { z } from 'zod'
import { BUDGETS, MESSAGE_MAX, MESSAGE_MIN, TOPICS } from '@/lib/contact'
export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name.').max(80, 'Name is too long.'),
  email: z.email('Please enter a valid email.').max(160),
  topics: z.array(z.enum(TOPICS)).max(TOPICS.length).default([]),
  budget: z.enum(BUDGETS).optional(),
  message: z
    .string()
    .trim()
    .min(MESSAGE_MIN, `A little more detail please (at least ${MESSAGE_MIN} characters).`)
    .max(MESSAGE_MAX, `Please keep it under ${MESSAGE_MAX} characters.`),
  /** Honeypot. Real people never see or fill this field. */
  website: z.string().max(0).optional(),
})

export type ContactInput = z.input<typeof contactSchema>
