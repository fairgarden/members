import { createHash } from 'node:crypto'
import path from 'node:path'
import { secretValues } from '@fairgarden/distribution/secrets'
import { policySourceFromEnv, type PolicySource } from '@fairgarden/policy'

/**
 * What the members service is told by its environment. Read on first use, so
 * a build does not need it. Loaded natively by the CLI too, so it keeps to
 * syntax Node can strip.
 */

const PACKAGE_NAME = '@fairgarden/members'

export interface Config {
  /** The monolith mount point, or `''` when running on its own. */
  mount: string
  clientId: string
  clientSecret: string | undefined
  /**
   * Encrypt the session cookie: the first seals, and every one opens, so a
   * secret rotated in (`FG_MEMBERS_SECRET="new old"`) signs nobody out.
   */
  sessionKeys: Uint8Array[]
  databaseUrl: string | undefined
  dataDir: string
  embeddedDatabasePort: number
  /**
   * The organization's policy (`FG_POLICY_*`, shared by every service), or
   * undefined for the built-in rules; and the Rego package holding this
   * service's rules, as a path.
   */
  policy: { source: PolicySource | undefined; package: string }
  /** How long decisions are kept, and whether they also go to standard output. */
  policyLog: { retentionDays: number; stdout: boolean }
}

export const env = (name: string): string | undefined => process.env[name]?.trim() || undefined
export const trimSlash = (value: string) => value.replace(/\/+$/, '')

/** One app a monolith mounts, as `MONOLITH_APPS` describes it. */
export interface MountedApp {
  mount: string
  /** Whether its routes sit under a tenant segment, so a preview has the tenant after its mount. */
  tenant?: boolean
}

/**
 * Where a monolith mounted each app it serves, this one included, and
 * whether each serves many tenants; empty on its own. Written out in full:
 * a monolith passes these through its `env` config, which Next substitutes
 * only for a literal member access.
 */
export const mountedApps = (): Record<string, MountedApp> => {
  try {
    const apps = JSON.parse(process.env.MONOLITH_APPS ?? '{}') as Record<string, MountedApp>
    const mounts = JSON.parse(process.env.MONOLITH_MOUNTS ?? '{}') as Record<string, string>
    for (const [pkg, mount] of Object.entries(mounts)) apps[pkg] ??= { mount }
    return apps
  } catch {
    return {}
  }
}

export const ID_PACKAGE = '@fairgarden/id'

/**
 * The public URL before any mount, for a deployment serving one tenant:
 * `FG_MEMBERS_URL`, else the Vercel deployment's domain, else localhost.
 * Serving many, each site's is the one its request came to.
 */
export const publicUrl = (): string => {
  const configured = env('FG_MEMBERS_URL')
  if (configured) return trimSlash(configured)
  const production = env('VERCEL_PROJECT_PRODUCTION_URL')
  if (env('VERCEL_ENV') === 'production' && production) return `https://${production}`
  const deployment = env('VERCEL_URL')
  if (deployment) return `https://${deployment}`
  return `http://localhost:${env('PORT') ?? '3020'}`
}

export const isLocal = (url: string): boolean => /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(url)

const policySettings = (): Config['policy'] => ({
  source: policySourceFromEnv(),
  package: (env('FG_MEMBERS_POLICY_PACKAGE') ?? 'fairgarden/members').replace(/\./g, '/'),
})

let cached: Config | undefined

/**
 * What the whole deployment is told, whichever site a request is for. Where
 * a site is, and the id service it signs in with, are the request's: see
 * `site.ts`.
 */
export const getConfig = (): Config => {
  if (cached) return cached
  const mounted = mountedApps()
  const mount = mounted[PACKAGE_NAME]?.mount ?? ''

  // Newest first, from its slots once rotated, or as set by hand.
  const secrets = secretValues('FG_MEMBERS_SECRET')
  if (secrets.length === 0 && !isLocal(publicUrl())) throw new Error('Set FG_MEMBERS_SECRET to a long random value.')

  // Beside the id service in a monolith, the client secret is the one
  // variable both apps read — the one id knows this service by. On its own,
  // it has to be said.
  const clientId = env('FG_MEMBERS_CLIENT_ID') ?? 'members'
  const own = secretValues('FG_MEMBERS_CLIENT_SECRET')
  const clientSecrets =
    own.length > 0 || mounted[ID_PACKAGE] === undefined
      ? own
      : secretValues(`FG_ID_SERVICE_${clientId.toUpperCase().replace(/-/g, '_')}_SECRET`)

  cached = {
    mount,
    clientId,
    // The newest: id accepts the ones before it until the next rotation.
    clientSecret: clientSecrets[0],
    sessionKeys: (secrets.length > 0 ? secrets : ['local development only']).map((secret) =>
      createHash('sha256').update(secret).digest()
    ),
    databaseUrl: env('FG_MEMBERS_DATABASE_URL') ?? env('DATABASE_URL') ?? env('POSTGRES_URL'),
    // Only for the embedded development database; not traced into a build.
    dataDir: path.resolve(/* turbopackIgnore: true */ env('FG_MEMBERS_DATA_DIR') ?? path.join('.data', 'members')),
    embeddedDatabasePort: Number(env('FG_MEMBERS_EMBEDDED_DATABASE_PORT') ?? 54320),
    policy: policySettings(),
    policyLog: {
      retentionDays: Number(env('FG_MEMBERS_POLICY_LOG_RETENTION_DAYS') ?? 400),
      stdout: env('FG_MEMBERS_POLICY_LOG_STDOUT') === 'true',
    },
  }
  return cached
}
