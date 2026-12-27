import type { Member } from './members.ts'

/** Free of anything that only runs on the server: the frame goes by it too. */
export const STANDING = ['active', 'probationary'] as const satisfies Member['status'][]

/** Whether somebody's membership is one, and not on hold. */
export const inStanding = ({ status }: Pick<Member, 'status'>): boolean => (STANDING as readonly string[]).includes(status)

/** Of those who referred somebody, the one who counts: an active member stays before anybody who is not, whichever way each did it, and otherwise whoever is named first. */
export const whoCounts = <One extends Pick<Member, 'status'>>(...referrers: readonly (One | undefined)[]): One | undefined =>
  referrers.find((one) => one?.status === 'active') ?? referrers.find((one) => one !== undefined)
