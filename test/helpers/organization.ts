import { execFileSync, spawnSync } from 'node:child_process'
import { generateKeyPairSync } from 'node:crypto'
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { ROOT } from './database'

/** An organization's documents, built and signed as a deployment has them. Needs the opa CLI. */

const opa = process.env.OPA ?? 'opa'
export const hasOpa = spawnSync(opa, ['version']).status === 0

const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const pem = (key = publicKey) => key.export({ type: 'spki', format: 'pem' }).toString()
export const someoneElsesKey = () => pem(generateKeyPairSync('ec', { namedCurve: 'P-256' }).publicKey)

/** The environment that runs examples/admission, once `change` has been at it; under a parent organization with documents of its own, where `parent` writes some. */
export const organization = (change?: (documents: string) => void, parent?: (documents: string) => void) => {
  const root = mkdtempSync(path.join(tmpdir(), 'policy-'))
  const documents = path.join(root, 'policies')
  cpSync(path.join(ROOT, 'examples/admission'), documents, { recursive: true })
  change?.(documents)
  const over = path.join(root, 'parent')
  if (parent) {
    mkdirSync(over)
    parent(over)
  }
  writeFileSync(path.join(root, 'key.pem'), privateKey.export({ type: 'pkcs8', format: 'pem' }))
  execFileSync(path.join(ROOT, 'node_modules', '.bin', 'fg-policy'), ['build', ...(parent ? ['--parent', 'parent'] : []), '--signing-key', 'key.pem', '--minify'], {
    cwd: root,
    env: { ...process.env, OPA: opa },
    stdio: 'ignore',
  })
  // The two a deployment has: one to decide, and the whole one to show.
  return {
    FG_POLICY_BUNDLE: path.join(root, 'policies.min.tar.br'),
    FG_POLICY_WHOLE_BUNDLE: path.join(root, 'policies.tar.gz'),
    FG_POLICY_PUBLIC_KEY: pem(),
  }
}
