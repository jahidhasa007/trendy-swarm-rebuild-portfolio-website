/* Plain constants for the client form; the zod schema lives in contact-schema.ts so the
   validator (about 60 KB) is only fetched when someone presses send. */
export const TOPICS = ['Website', 'Portfolio', 'E-commerce', 'POS or business system', 'AI agent', 'Something else'] as const
export const BUDGETS = ['Under $500', '$500 to $2k', '$2k to $5k', '$5k+', 'Not sure yet'] as const

export const MESSAGE_MIN = 20
export const MESSAGE_MAX = 2000

export type ContactField = 'name' | 'email' | 'message'
