import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

/** What an organization's documents say, written as procedure writes it, for `organization` to build. */

/** The package of the garden in examples/admission. */
export const GARDEN = 'handbook["maple-street-community-garden"]'

export type Documents = (documents: string) => void
interface Fact {
  type: 'yes-no' | 'number' | 'choice'
  label: string
  negative?: string
  unit?: string
  choices?: { id: string; label: string }[]
}
interface Rule {
  title: string
  standard: string
  facts: Record<string, Fact>
  /** Each by what it is so by, in Rego, of `facts`; and what it says where it isn't. */
  asks: Record<string, { by: string[]; is: string; reason: string }>
}

/** A rule of the organization's, as procedure writes one. */
export const rule = (id: string, { title, standard, facts, asks }: Rule): Documents => (documents) => {
  mkdirSync(path.join(documents, 'said'), { recursive: true })
  const requirements = Object.entries(asks).map(([name, { by, reason }]) => ({ id: name, reason, condition: { match: 'all', tests: by.map((fact) => ({ fact })) } }))
  writeFileSync(
    path.join(documents, 'said', `${id}.rego`),
    [
      '# METADATA',
      `# title: "${title}"`,
      '# custom:',
      '#   policy:',
      `#     id: "${id}"`,
      '#     kind: "permission"',
      `#     facts: ${JSON.stringify(Object.entries(facts).map(([name, fact]) => ({ id: name, ...fact })))}`,
      `#     requirements: ${JSON.stringify(requirements)}`,
      `package ${GARDEN}.policies["${id}"]`,
      '',
      'import rego.v1',
      '',
      '# METADATA',
      `# title: "${title}"`,
      '# entrypoint: true',
      '# custom:',
      '#   kind: permission',
      `#   standard: ${standard}`,
      'decision := {"allow": allow, "reasons": reasons, "missing": missing}',
      '',
      'facts := input.facts',
      `missing := [id | some id in ${JSON.stringify(Object.keys(facts))}; not id in object.keys(input.facts)]`,
      'default allow := false',
      'allow if { count(missing) == 0; count(reasons) == 0 }',
      ...Object.entries(asks).map(([name, { is }]) => `met contains "${name}" if ${is}`),
      `reasons[id] := words if { count(missing) == 0; some id, words in ${JSON.stringify(Object.fromEntries(Object.entries(asks).map(([name, { reason }]) => [name, reason])))}; not id in met }`,
      '',
    ].join('\n')
  )
}

/** Any other of them, by its Rego. */
export const says = (id: string, standard: string, kind: 'permission' | 'choice' | 'statement', rego: string, facts: Record<string, Fact> = {}): Documents => (documents) => {
  mkdirSync(path.join(documents, 'said'), { recursive: true })
  const policy = Object.keys(facts).length === 0 ? '' : `# custom:\n#   policy:\n#     id: "${id}"\n#     facts: ${JSON.stringify(Object.entries(facts).map(([name, fact]) => ({ id: name, ...fact })))}\n`
  writeFileSync(path.join(documents, 'said', `${id}.rego`), `# METADATA\n# title: What there is\n${policy}package ${GARDEN}.policies["${id}"]\n\nimport rego.v1\n\n# METADATA\n# title: What there is\n# entrypoint: true\n# custom:\n#   kind: ${kind}\n#   standard: ${standard}\n${rego}\n`)
}

export const all = (...those: Documents[]): Documents => (documents) => {
  for (const one of those) one(documents)
}
