import type { LocalizationConfig } from '@fairgarden/localization'

/**
 * How every `_locales/` section reads the page it is on. Imported by client
 * components too, so keep this free of anything that only runs in a request.
 *
 * Dates are written in UTC, on the server and in the browser alike.
 *
 * No isolation marks around what a message is given, for as long as every
 * locale reads left to right: they are invisible, and go along when someone
 * copies their email address out of a sentence. Take the line out with the
 * first right-to-left locale, whose sentences need them.
 */
export default {
  timeZone: 'UTC',
  useIsolating: false,
} satisfies LocalizationConfig
