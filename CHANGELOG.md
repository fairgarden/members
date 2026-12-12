# Changelog

## 0.1.0-alpha.0

- **Breaking:** Rotated secrets are pointed at by `FG_MEMBERS_ROTATION` and its like, not `*_SECRET_CURRENT`, which Vercel flagged as a readable secret; needs `@fairgarden/distribution` 0.1.0-alpha.8 ([#8](https://github.com/fairgarden/members/pull/8))
- Update dependencies, among them Next 16.5, ESLint 10 and PGlite 0.6. PGlite 0.6 runs PostgreSQL 19, which cannot open the PostgreSQL 18 database an earlier version left in `.data/members`: delete that directory and the next start creates and migrates a new one ([#4](https://github.com/fairgarden/members/pull/4))
- Don't install a second workspace before `pnpm run` inside a distribution ([#5](https://github.com/fairgarden/members/pull/5))
- Commit a deduped `pnpm-lock.yaml`, so CI and releases install exactly what was resolved ([#6](https://github.com/fairgarden/members/pull/6))
- Serves many tenants, each a site on a domain of its own, through `@fairgarden/indicators`' tenant segment: pages move under `[tenant]/[locale]/[prefs]/[flags]` like id's (with the same `theme` cookie, a theme toggle and a locale proxy) and the API under `api/[tenant]`, while signing in stays at `/auth/*` for every locale and theme, every member, referral and logged decision is the tenant's, sessions are bound to their site, and each site signs in with the id service for its own tenant (`FG_MEMBERS_ID_URL` may name it with `{tenant}`); `FG_TENANT` serves one tenant as before. **Breaking:** migration `0004_tenants` deletes every member, referral and logged decision, and the release before cannot run against the new schema, so rolling a deployment back past it is not supported ([#7](https://github.com/fairgarden/members/pull/7))
- A query failing on a table or column the database does not have logs, once, that the database has not been migrated to this release and how to migrate it, previews included ([#7](https://github.com/fairgarden/members/pull/7))
- The pages' words are in `.ftl` files, through `@fairgarden/localization`: English only, ready for another language. Needs `@fairgarden/design` 0.1.0-alpha.4, whose components hold no words of their own ([#10](https://github.com/fairgarden/members/pull/10))
- The links to the organization's policy are after the sentences about it, and who is signed in is on a line of its own ([#10](https://github.com/fairgarden/members/pull/10))
