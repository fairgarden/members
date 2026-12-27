import type { Member } from './members.ts'

/** Free of anything that only runs on the server: the frame goes by it too. */
export const STANDING = ['active', 'probationary'] as const satisfies Member['status'][]

/** Whether somebody's membership is one, and not on hold. */
export const inStanding = ({ status }: Pick<Member, 'status'>): boolean => (STANDING as readonly string[]).includes(status)
