import type { Metadata } from 'next'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { ScrollArea } from '@fairgarden/design/data/scroll-area'
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@fairgarden/design/disclosure/collapsible'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Tag } from '@fairgarden/design/feedback/tag'
import type from '@fairgarden/design/utils/type.module.css'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { href, type Place } from '@fairgarden/members/lib/href'
import { Link } from '@fairgarden/members/lib/link'
import type { PageProps } from '@fairgarden/members/lib/member-page'
import { policyForAnyone, type DisclosedPackage, type DocumentPage, type Layer } from '@fairgarden/members/lib/policy'
import { Note, Page, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { Words } from '@fairgarden/members/lib/ui/Words'
import { viewerOf } from '@fairgarden/members/lib/viewer'
import { LocalePolicy } from './_locales'
import styles from './policy.module.css'

export async function generateMetadata(): Promise<Metadata> {
  return { title: await Locale.Policy.text() }
}

function RelatedLinks({ related }: { related: DisclosedPackage['related'] }) {
  if (related.length === 0) return null
  return (
    <span className={styles.links}>
      {related.map((resource) => (
        <TextLink key={resource.ref} href={resource.ref} rel="noreferrer">
          {resource.description ?? resource.ref}
        </TextLink>
      ))}
    </span>
  )
}

/** Whose rules a file holds: the organization's, or the package they came from. */
function LayerTag({ layer }: { layer: Layer | undefined }) {
  if (!layer) return null
  const name = layer.package?.split('/').pop() ?? layer.path
  return (
    <span>
      <Tag>
        {layer.role === 'organization' ? <LocalePolicy.LayerOrganization /> : <LocalePolicy.LayerFrom name={layer.version ? `${name} ${layer.version}` : name} />}
      </Tag>
    </span>
  )
}

/** A file of rules, folded away: by its name, where there is more than one to tell apart. */
function Source({ source, layers, named = true }: { source: DisclosedPackage['sources'][number]; layers: readonly Layer[]; named?: boolean }) {
  return (
    <Collapsible>
      <CollapsibleTrigger openLabel={<span className={styles.path}>{named ? <LocalePolicy.HideSource path={source.path} /> : <LocalePolicy.HideRego />}</span>}>
        <span className={styles.path}>{named ? <LocalePolicy.ReadSource path={source.path} /> : <LocalePolicy.ReadRego />}</span>
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <div className={styles.source}>
          <LayerTag layer={layers.find(({ path }) => path === source.layer)} />
          {/* As it is written: a long line is scrolled to, with the keyboard too, rather than broken. */}
          <ScrollArea kind="wide" label={source.path} className={styles.code}>
            <pre className={type.typeData} dir="ltr">
              {source.text}
            </pre>
          </ScrollArea>
        </div>
      </CollapsiblePanel>
    </Collapsible>
  )
}

/**
 * One of the organization's own policies, as its documents are read: the
 * words that were adopted, and under them, folded away, the Rego a program
 * reads them as. Where a policy has no page, what its Rego says in words.
 */
function OwnPolicy({ page: { title, words }, packages, layers }: { page: DocumentPage; packages: readonly DisclosedPackage[]; layers: readonly Layer[] }) {
  return (
    <Section title={<bdi>{title}</bdi>}>
      {words ? <Words>{words}</Words> : null}
      {packages.map((pkg) => (
        <Stack key={pkg.name} tight>
          {packages.length > 1 ? (
            <strong>
              <bdi>{pkg.title ?? pkg.name}</bdi>
            </strong>
          ) : null}
          {words
            ? null
            : pkg.decisions.map(({ path, description }) =>
                description ? (
                  <p key={path} dir="auto" className={styles.words}>
                    {description}
                  </p>
                ) : null
              )}
          <RelatedLinks related={[...pkg.related, ...pkg.decisions.flatMap(({ related }) => related)]} />
          {pkg.sources.map((source) => (
            <Source key={source.path} source={source} layers={layers} named={pkg.sources.length > 1} />
          ))}
        </Stack>
      ))}
    </Section>
  )
}

/** Rules members decides by, with what each decision is for. */
function PackageSection({ pkg, layers }: { pkg: DisclosedPackage; layers: readonly Layer[] }) {
  return (
    <Stack>
      <h3 className={type.typeSubhead}>{pkg.title ?? pkg.name}</h3>
      {pkg.description ? <p dir="auto">{pkg.description}</p> : null}
      <RelatedLinks related={pkg.related} />
      <ul className={styles.list}>
        {pkg.decisions.map((decision) => (
          <li key={decision.path} className={styles.decision}>
            <strong>{decision.title ?? decision.name}</strong>
            {decision.description ? <span className={styles.words} dir="auto">{decision.description}</span> : null}
            <RelatedLinks related={decision.related} />
          </li>
        ))}
      </ul>
      {pkg.sources.map((source) => (
        <Source key={source.path} source={source} layers={layers} />
      ))}
    </Stack>
  )
}

/** With fewer than these, whoever reads them sees where each is. */
const NEEDS_CONTENTS = 4

const anchorOf = (index: number) => `policy-${index + 1}`

/**
 * The terms of membership, for whoever they are about: what the organization
 * has decided on joining and on being a member, in its own words, and then the
 * rules members goes by, on who may join and what of a membership other
 * services learn. The rest of the organization's policy is not here, nor is
 * what it keeps to itself. Anyone may read it, signed in or not, as somebody
 * does before they join.
 */
export default async function PolicyPage({ params }: PageProps) {
  const { tenant, locale } = await params
  const place: Place = { tenant, locale }
  const { site, member } = await viewerOf(tenant)
  const { engine, disclosure, pages, unavailable } = await policyForAnyone(site)
  const rules = disclosure?.packages.filter(({ about }) => !about) ?? []
  return (
    <Page
      // A member has it in the sidebar, beside everything else.
      eyebrow={
        member ? undefined : (
          <TextLink render={<Link href="/" />}>
            <Locale.Members />
          </TextLink>
        )
      }
      title={<Locale.Policy />}
      lede={<Locale.TermsLede />}
    >
      {unavailable ? (
        <Alert status="danger" statusLabel={<Locale.StatusError />} title={<LocalePolicy.Unavailable />}>
          <LocalePolicy.UnavailableDetail />
        </Alert>
      ) : engine === 'builtin' ? (
        <p>
          <LocalePolicy.PolicyBuiltinNote />
        </p>
      ) : !disclosure ? (
        <Alert status="info" statusLabel={<Locale.StatusInformation />} title={<LocalePolicy.Undisclosed />}>
          <LocalePolicy.UndisclosedDetail />
        </Alert>
      ) : null}
      {pages.length >= NEEDS_CONTENTS ? (
        <nav aria-labelledby="contents">
          <h2 id="contents" className={type.typeFieldLabel}>
            <LocalePolicy.Contents />
          </h2>
          <ol className={styles.contents}>
            {pages.map(({ title, packages }, index) => (
              <li key={packages[0]}>
                <TextLink href={`#${anchorOf(index)}`}>
                  <bdi>{title}</bdi>
                </TextLink>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      {pages.map((page, index) => (
        <div key={page.packages[0]} id={anchorOf(index)}>
          <OwnPolicy page={page} packages={disclosure!.packages.filter(({ name }) => page.packages.includes(name))} layers={disclosure!.layers} />
        </div>
      ))}
      {disclosure && rules.length > 0 ? (
        <Section title={<LocalePolicy.Rules />}>
          <p>
            <LocalePolicy.RulesNote />
          </p>
          {rules.map((pkg) => (
            <PackageSection key={pkg.name} pkg={pkg} layers={disclosure.layers} />
          ))}
          <p>
            <TextLink href={href('/api/v1alpha1/policies/current/bundle', place)} download>
              <LocalePolicy.DownloadPolicy />
            </TextLink>
          </p>
        </Section>
      ) : null}
      {disclosure?.withheld ? (
        <Note>
          <LocalePolicy.Withheld />
        </Note>
      ) : null}
    </Page>
  )
}
