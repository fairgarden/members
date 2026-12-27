import { unstable_rethrow } from 'next/navigation'
import { withoutValues } from '@fairgarden/members/lib/log'

/**
 * What was looked up, or undefined where it can't be: for what is beside other
 * things on a page, which are not to go with it.
 */
export const ifFound = async <Found>(what: string, looking: Promise<Found>): Promise<Found | undefined> => {
  try {
    return await looking
  } catch (error) {
    unstable_rethrow(error)
    console.error(`[members] ${what} could not be looked up`, withoutValues(error))
    return undefined
  }
}
