import { isDay } from './hours-written.ts'
import type { HeldMeeting } from './schema.ts'
import { isBody, type Body } from './seats.ts'
import { isObject } from './services.ts'

/** What the service that holds the meetings says of anything that one decided, whatever that is: what it goes by, which time it is told, and where it was decided. */
export interface Decided {
  uid: string
  revision: number
  meeting: HeldMeeting & { body: Body }
}

export const LONGEST = 200

/** A name on one line, as it was typed or not. */
export const lineIn = (value: unknown): string | undefined => {
  const line = typeof value === 'string' ? value.normalize('NFC').replace(/\s+/g, ' ').trim() : ''
  return line !== '' && line.length <= LONGEST ? line : undefined
}

/** What is told, or what is wrong with it. `at` is where the service that tells it is. */
export const decidedIn = ({ uid, revision, meeting }: { uid: unknown; revision: unknown; meeting: unknown }, at: string): Decided | string => {
  if (typeof uid !== 'string' || !/^[\w.:-]{1,100}$/.test(uid)) return 'spec.uid is what the decision goes by: up to 100 letters, digits, hyphens and dots.'
  if (typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 1 || revision > 2 ** 31 - 1) return 'spec.revision is a whole number from 1 on, higher each time the decision is put right.'
  if (!isObject(meeting)) return 'spec.meeting is where it was decided: body, name, heldOn and url.'
  const { body, heldOn, url } = meeting
  const name = lineIn(meeting.name)
  if (!isBody(body)) return 'spec.meeting.body is who met: membership, board, executive, officers, or committee: and what a committee goes by.'
  if (!name) return `spec.meeting.name is what the meeting was called, in up to ${LONGEST} letters.`
  if (typeof heldOn !== 'string' || !isDay(heldOn)) return 'spec.meeting.heldOn is the day it was held: 2027-01-12.'
  if (typeof url !== 'string' || url.length > 2000 || !URL.canParse(url) || !(url === at || url.startsWith(`${at}/`))) return 'spec.meeting.url is where its minutes are, at the service that sends this.'
  return { uid, revision, meeting: { body, name, heldOn, url } }
}
