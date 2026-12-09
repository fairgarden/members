# Changelog

## 0.1.0-alpha.0

- Update dependencies, among them Next 16.5, ESLint 10 and PGlite 0.6. PGlite 0.6 runs PostgreSQL 19, which cannot open the PostgreSQL 18 database an earlier version left in `.data/members`: delete that directory and the next start creates and migrates a new one ([#4](https://github.com/fairgarden/members/pull/4))
- Don't install a second workspace before `pnpm run` inside a distribution ([#5](https://github.com/fairgarden/members/pull/5))
- Commit a deduped `pnpm-lock.yaml`, so CI and releases install exactly what was resolved ([#6](https://github.com/fairgarden/members/pull/6))
