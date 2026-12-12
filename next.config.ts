import type { NextConfig } from 'next'
import { withMonolithicPortability } from '@fairgarden/monolith'
import { withFairGardenIndicators } from '@fairgarden/indicators/withFairGardenIndicators'
import { withLocalization } from '@fairgarden/localization/next'
// With the extension: a monolith loads this file with Node itself, which
// resolves a relative import only when it has one.
import { indicators } from './lib/indicators.ts'
// import localesPlugin from '@react-aria/optimize-locales-plugin'

const nextConfig: NextConfig = {
  rewrites: async () => {
    return {
      // beforeFiles: [
      //   {
      //     source: '/:path*',
      //     has: [{ type: 'query', key: '__nextLocale' }],
      //     destination: '/:__nextLocale/:path*?__nextLocale=:__nextLocale',
      //   },
      // ],
      // afterFiles: [
      //   {
      //     source: '/:path*',
      //     has: [{ type: 'query', key: '__nextLocale' }],
      //     destination: '/:__nextLocale/:path*?__nextLocale=:__nextLocale',
      //   },
      // ],
      // fallback: [
      //   {
      //     source: '/:path*',
      //     has: [{ type: 'query', key: '__nextLocale' }],
      //     destination: '/:__nextLocale/:path*?__nextLocale=:__nextLocale',
      //   },
      // ],
    }
  },
  // webpack(config, { isServer }) {
  //   if (!isServer) {
  //     config.plugins.push(localesPlugin.webpack({ locales: ['en-US'] }))
  //   }
  //   return config
  // },
}

// The tenant goes into the path — see lib/indicators.ts — and the portability
// check reports anything a monolith could not mount. The `.ftl` files are the
// app's messages, in each `_locales/` folder. Their plugin goes last: it
// returns a function of the phase, which the check could not read.
export default withLocalization(
  withMonolithicPortability(withFairGardenIndicators(nextConfig, indicators)),
  { source: 'en' }
)
