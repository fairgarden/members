import { askIdService } from './id-service.ts'
import type { Site } from './site.ts'

/**
 * Having the id service invite somebody to have an account, by email: the
 * first says that the organization is set up, and that anybody can have one
 * from then on. The contract, `Invitation`, is the id service's: the request
 * is signed with the key this service signs in with, for one address, once.
 */

/** An email is sent before it answers. */
const PATIENCE_MS = 20_000

export const sendInvitation = async (site: Site, email: string, locale: string | undefined): Promise<void> => {
  await askIdService(site, {
    kind: 'Invitation',
    path: 'invitations',
    type: 'fg-invitation+jwt',
    subject: email,
    spec: { email, url: site.url, ...(locale ? { locale } : {}) },
    patienceMs: PATIENCE_MS,
  })
}
