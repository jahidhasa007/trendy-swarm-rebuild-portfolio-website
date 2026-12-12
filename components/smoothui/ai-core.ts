/** The poses an AI presence can take. Shared by the orb face and anything that drives it. */
export const AI_STATES = ['idle', 'listening', 'thinking', 'speaking', 'paused', 'review', 'done', 'blocked'] as const

export type AIState = (typeof AI_STATES)[number]
