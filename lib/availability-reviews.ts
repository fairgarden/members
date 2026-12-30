import { howManyAreFree } from './availability.ts'
import { MOST_MINUTES, type Purpose } from './availability-written.ts'
import { askedBy, type Review } from './services.ts'

/**
 * `POST /api/v1alpha1/availabilityreviews`: the service that plans meetings,
 * or the one that keeps the documents, asking how many of some members are
 * free when. It says who is to come, as it knows them by their accounts, and
 * is told how many can, by the day and the time, with the best times there
 * are. It is never told who.
 *
 * Times are as on a clock where the organization is: what comes back has no
 * time zone, as what members say has none.
 */

const FOR: Record<string, Purpose> = { Meeting: 'meetings', WorkDay: 'volunteering' }
/** More than any organization here has members. */
const MOST_ACCOUNTS = 10_000

interface AvailabilitySpec {
  purpose: string
  accounts: string[]
  minutes: number
  from: string
  to: string
}

/** The end of a day can be asked up to. */
const CLOCK = /^(?:(?:[01]\d|2[0-3]):[0-5]\d|24:00)$/
const isClock = (value: unknown): value is string => typeof value === 'string' && CLOCK.test(value)

const read = ({ purpose, accounts, minutes, from = '08:00', to = '22:00', ...others }: Record<string, unknown>): AvailabilitySpec | string => {
  const [unknown] = Object.keys(others)
  if (unknown !== undefined) return `spec.${unknown} means nothing here.`
  if (typeof purpose !== 'string' || !Object.hasOwn(FOR, purpose)) return `spec.purpose is what they would come to: ${Object.keys(FOR).join(' or ')}.`
  if (!Array.isArray(accounts) || accounts.length > MOST_ACCOUNTS || !accounts.every((one): one is string => typeof one === 'string' && one !== '' && one.length <= 255)) return `spec.accounts is a list of up to ${MOST_ACCOUNTS} accounts, each as the id service names it.`
  if (typeof minutes !== 'number' || !Number.isInteger(minutes) || minutes < 1 || minutes > MOST_MINUTES) return `spec.minutes is how long it takes: a whole number up to ${MOST_MINUTES}.`
  if (!isClock(from) || !isClock(to) || from >= to) return 'spec.from and spec.to are the times of day that it can be between: 08:00 and 22:00.'
  return { purpose, accounts, minutes, from, to }
}

const REVIEW: Review<AvailabilitySpec> = {
  kind: 'AvailabilityReview',
  typ: 'fg-availability+jwt',
  from: ['meetings', 'procedure'],
  read,
  review: async ({ tenant }, spec, { name }) => {
    const { slots, suggested, countedAt, ...told } = await howManyAreFree(tenant, { ...spec, purpose: FOR[spec.purpose], service: name })
    return { ...told, ...(countedAt ? { countedAt: countedAt.toISOString() } : {}), slots, suggested }
  },
}

export const reviewAvailability = (request: Request, segment: unknown): Promise<Response> => askedBy(request, segment, REVIEW)
