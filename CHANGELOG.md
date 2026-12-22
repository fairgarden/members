# Changelog

## 0.1.0-alpha.5

## 0.1.0-alpha.4

- The policy that decides is the minified one, which is smaller to load, with the whole one kept beside it; needs `@fairgarden/policy` 0.1.0-alpha.5 and `@fairgarden/distribution` 0.1.0-alpha.13 ([#26](https://github.com/fairgarden/members/pull/26))
- What procedure adopts reaches the service without a deployment: it is told, fetches its own part of the policy and keeps it in its database. Nothing decides by it yet. Deployed apart from procedure, `FG_MEMBERS_PROCEDURE_URL` says where that is ([#27](https://github.com/fairgarden/members/pull/27))
- Members has the terms of membership on a page of its own, `/policy`, for anyone to read: the organization's policies on joining and being a member, as its documents have them, with the Rego folded away, and then the rules Members goes by, to download. The join page links to it, where it used to link to the id service's, and a member has it in the sidebar. What is in none of those and nobody outside can read is left out ([#27](https://github.com/fairgarden/members/pull/27))
- Where one deployment serves many sites, a site’s own address is `https` on the usual port, or the scheme and port of `FG_MEMBERS_URL`, and no longer whatever a request says it is ([#27](https://github.com/fairgarden/members/pull/27))

## 0.1.0-alpha.3

- The policies pass Regal: extension points keep their body of `false`, with Regal told the constant condition is meant, `members_asks` is `asks`, and long lines are wrapped ([#24](https://github.com/fairgarden/members/pull/24))

## 0.1.0-alpha.2

- Text is as large as the device is set to make it in browsers that support `<meta name="text-scale">`, and the viewport is `width=device-width`, without Next's `initial-scale=1` ([#21](https://github.com/fairgarden/members/pull/21))
- On Apple devices text starts at 16 px and follows the reader's text size, through design 0.1.0-alpha.7's `DocumentHead` and viewport. The viewport is back at `initial-scale=1`, so a page that runs wider than the screen in large text scrolls sideways instead of zooming out ([#22](https://github.com/fairgarden/members/pull/22))

## 0.1.0-alpha.1

## 0.1.0-alpha.0

- **Breaking:** Rotated secrets are pointed at by `FG_MEMBERS_ROTATION` and its like, not `*_SECRET_CURRENT`, which Vercel flagged as a readable secret; needs `@fairgarden/distribution` 0.1.0-alpha.8 ([#8](https://github.com/fairgarden/members/pull/8))
- Update dependencies, among them Next 16.5, ESLint 10 and PGlite 0.6. PGlite 0.6 runs PostgreSQL 19, which cannot open the PostgreSQL 18 database an earlier version left in `.data/members`: delete that directory and the next start creates and migrates a new one ([#4](https://github.com/fairgarden/members/pull/4))
- Don't install a second workspace before `pnpm run` inside a distribution ([#5](https://github.com/fairgarden/members/pull/5))
- Commit a deduped `pnpm-lock.yaml`, so CI and releases install exactly what was resolved ([#6](https://github.com/fairgarden/members/pull/6))
- Serves many tenants, each a site on a domain of its own, through `@fairgarden/indicators`' tenant segment: pages move under `[tenant]/[locale]/[prefs]/[flags]` like id's (with the same `theme` cookie, a theme toggle and a locale proxy) and the API under `api/[tenant]`, while signing in stays at `/auth/*` for every locale and theme, every member, referral and logged decision is the tenant's, sessions are bound to their site, and each site signs in with the id service for its own tenant (`FG_MEMBERS_ID_URL` may name it with `{tenant}`); `FG_TENANT` serves one tenant as before. **Breaking:** migration `0004_tenants` deletes every member, referral and logged decision, and the release before cannot run against the new schema, so rolling a deployment back past it is not supported ([#7](https://github.com/fairgarden/members/pull/7))
- A query failing on a table or column the database does not have logs, once, that the database has not been migrated to this release and how to migrate it, previews included ([#7](https://github.com/fairgarden/members/pull/7))
- The pages' words are in `.ftl` files, through `@fairgarden/localization`: English only, ready for another language. Needs `@fairgarden/design` 0.1.0-alpha.4, whose components hold no words of their own ([#10](https://github.com/fairgarden/members/pull/10))
- The links to the organization's policy are after the sentences about it, and who is signed in is on a line of its own ([#10](https://github.com/fairgarden/members/pull/10))
- Speaks the languages id does: English and New York City's designated citywide languages under Local Law 30, Italian and German. A page is in the one the id service says someone prefers, and can show another for now, on that browser alone. Needs `@fairgarden/indicators` 0.1.0-alpha.2 and `@fairgarden/localization` 0.1.0-alpha.1 ([#11](https://github.com/fairgarden/members/pull/11))
- Signing out forgets the person's gender in that browser, so the next one there is not addressed as they were ([#11](https://github.com/fairgarden/members/pull/11))
- **Breaking:** Pronouns are gone, from the profile and from the `membership` claim: the id service asks how to address someone, and shares it in `profile`. The column stays until the next release, for the one before this ([#11](https://github.com/fairgarden/members/pull/11))
- Signing in no longer takes an email address. One that was not shared, or is not verified yet, reaches the policy as missing or `null`, and keeps nobody out of the app. `members_members.email` may be null, for an organization whose own OPA server admits someone without one ([#11](https://github.com/fairgarden/members/pull/11))
- **Breaking:** Joining takes a shared, verified email address, under any organization's rules. The join page says so in the reader's language ([#11](https://github.com/fairgarden/members/pull/11))
- Every page has a bar with the site's logo and the account menu, and a member's pages a sidebar: membership, profile, referrals and appearance, each a page of its own where there was one. They are on the `heather` ground rather than in a card on paper. Opened signed out, one signs in and comes back ([#12](https://github.com/fairgarden/members/pull/12))
- Goes by the name and logo the id service has for it, at `brands/<client ID>`, or by its own name alone where it has none. Needs the `@fairgarden/id` that has them for a logo to show ([#12](https://github.com/fairgarden/members/pull/12))
- When the embedded database cannot be migrated, every request says why. The second used to say the database could not be started ([#12](https://github.com/fairgarden/members/pull/12))
- Serves the logo at its own address, passing `/brand/<digest>.svg` on to the id service when that is at another origin, so a page opens no second connection for it. `FG_MEMBERS_ID_URL` has to be there when it builds ([#12](https://github.com/fairgarden/members/pull/12))
- Says what it is called in every language it speaks, for the id service to list it by. **Breaking:** deployed apart from it, the id service's build asks for `FG_ID_SERVICE_MEMBERS_NAME`, which says so; `pnpm dist env setup` sets it ([#12](https://github.com/fairgarden/members/pull/12))
- No page can be framed by another site ([#12](https://github.com/fairgarden/members/pull/12))
- Following a link in the sidebar shows the page at once, with its title, its labels and skeletons for what is loading, instead of the last page until the server is done. Needs `@fairgarden/design` 0.1.0-alpha.5 ([#14](https://github.com/fairgarden/members/pull/14))
- A member's referral links are under the button that makes one, so it stays where it is ([#14](https://github.com/fairgarden/members/pull/14))
- **Breaking:** signs in to the id service to the FAPI 2.0 Security Profile, with a key of its own instead of a secret the two share: what it asks for is pushed ahead of the browser, and the tokens it is given are tied to a key made for that sign-in. `FG_MEMBERS_CLIENT_SECRET` and `FG_ID_SERVICE_MEMBERS_SECRET` are no longer read. Needs the `@fairgarden/id` that asks for this ([#15](https://github.com/fairgarden/members/pull/15))
- Has keys of its own for each tenant, published at `/auth/jwks` on each site, made the first time someone signs in there and replaced every thirty days. They are kept in the database, encrypted with `FG_MEMBERS_SECRET`, which can be rotated without the id service being told: the one in use encrypts, the ones either side of it only decrypt, and every tenant's keys move to it by themselves. Needs `@fairgarden/distribution` 0.1.0-alpha.8. Migration `0006_client_keys` adds a table ([#15](https://github.com/fairgarden/members/pull/15))
- `pnpm keys` lists those keys, and replaces them before their time or, with `--retire`, at once, for one tenant or `--all-tenants`, with only the database ([#15](https://github.com/fairgarden/members/pull/15))
- `POST keyrotations` does the same without the database at hand, for whoever sends the deployment's `FG_OPERATOR_TOKEN`, a secret each value of which works once ([#15](https://github.com/fairgarden/members/pull/15))
- Every page and API answer has `X-Content-Type-Options: nosniff`, which certifying an app asks for ([#16](https://github.com/fairgarden/members/pull/16))
- A deployment of one site is built with its name and logos, from the `brand/` it is deployed from, so both are in the first HTML and the id service is not asked. One that serves many sites, or is built with no `brand/`, asks as before. `FG_BRAND_DIR` names another folder, or `none`. Needs `@fairgarden/distribution` 0.1.0-alpha.9 ([#17](https://github.com/fairgarden/members/pull/17))
- The account menu is a person in the bar, with the language and the theme at its foot, for everyone signed in. `/appearance` is gone. Choosing a theme changes the page where it is, so nothing typed in it is lost. Needs `@fairgarden/indicators` 0.1.0-alpha.3 ([#18](https://github.com/fairgarden/members/pull/18))
- Membership lists someone's status, since when they are a member and their roles. What is in the way of joining is in one notice, with what to do about it under it. Saving a profile says so at the foot of the window ([#18](https://github.com/fairgarden/members/pull/18))
