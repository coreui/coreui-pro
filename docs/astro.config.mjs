import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

import { defineConfig } from 'astro/config'
import mdx from '@astrojs/mdx'
import { coreuiDocs } from '@coreui/astro-docs/integration'

// The engine derives Astro's `site` + `base` from `seo.url` in config.yml; a redirect
// target has to carry the same base, so take it from the same source.
const config = readFileSync(new URL('./src/data/config.yml', import.meta.url), 'utf8')
const version = process.env.COREUI_DOCS_VERSION || config.match(/^version:\s*['"]?([^'"\s]+)/m)?.[1]
const base = new URL(config.match(/^\s{2}url:\s*(\S+)/m)[1]).pathname.replace(/\/$/, '') +
  (version ? `/${version}` : '')

export default defineConfig({
  // Publish URL (site + base) is config-driven: coreuiDocs({ libraryConfig: 'src/styles/_library-config.scss' }) reads `seo.url` from
  // src/data/config.yml and sets Astro's `site` + `base` from it.
  // Vanilla JS docs render the examples as static HTML (no framework island), so there's
  // no React/Vue integration — just the engine + MDX.
  //
  // Docs are the Astro root (docs/) but dependencies live at the repo root, so the
  // library project has no docs/node_modules. Send Astro's and Vite's caches to the
  // repo-root `.cache/` (where eslint/stylelint caches already live; gitignored), so
  // the build never recreates docs/node_modules. Paths are relative to this root.
  // Build straight to the repo-root `_site/` (the directory the deploy workflow
  // publishes) so there's a single output — no separate `docs/dist` to keep in sync.
  // `/forms/checks-radios/` split into three pages in v6. The old URL has years of
  // inbound links, so it keeps resolving — Astro emits a meta-refresh page for a
  // static build, which is what gh-pages serves. Astro does not prepend `base` to a
  // redirect target, so read it from the same config the engine does.
  redirects: {
    '/forms/checks-radios/': `${base}/forms/checkbox/`,
    '/forms/stepper/': `${base}/components/stepper/`,
    // Accessibility moved out of Getting started into a section of its own in v6.
    '/getting-started/accessibility/': `${base}/accessibility/overview/`,
    // `/components/navs-tabs/` split into a nav page and a tab page in v6.
    '/components/navs-tabs/': `${base}/components/nav/`,
    // The `.text-bg-*` helpers are gone in v6; the theme utilities replace them.
    '/helpers/color-background/': `${base}/utilities/theme/`,
    // `/utilities/` went from grouped pages to one page per property in v6. Each old
    // URL points at the property that carried the page's name.
    '/utilities/sizing/': `${base}/utilities/width/`,
    '/utilities/spacing/': `${base}/utilities/margin/`,
    '/utilities/borders/': `${base}/utilities/border/`,
    '/utilities/text/': `${base}/utilities/font-size/`,
    '/utilities/interactions/': `${base}/utilities/user-select/`,
    // `.ratio` became a native aspect-ratio utility in v6.
    '/helpers/ratio/': `${base}/utilities/aspect-ratio/`,
    // `.link-{color}` gave way to the theme classes in v6.
    '/helpers/colored-links/': `${base}/utilities/link/`,
    // Download and Contents merged into one Install page.
    '/getting-started/download/': `${base}/getting-started/install/`,
    '/getting-started/contents/': `${base}/getting-started/install/`,
    // The build-tool pages and Laravel moved into a single Guides section.
    '/getting-started/webpack/': `${base}/guides/webpack/`,
    '/getting-started/parcel/': `${base}/guides/parcel/`,
    '/getting-started/vite/': `${base}/guides/vite/`,
    '/getting-started/build-tools/': `${base}/guides/build-tools/`,
    '/integration-guides/laravel/': `${base}/guides/laravel/`,
    // Component pages took the singular slug the framework editions use.
    '/components/alerts/': `${base}/components/alert/`,
    '/components/buttons/': `${base}/components/button/`,
    '/components/dropdowns/': `${base}/components/dropdown/`,
    '/components/loading-buttons/': `${base}/components/loading-button/`,
    '/components/placeholders/': `${base}/components/placeholder/`,
    '/components/popovers/': `${base}/components/popover/`,
    '/components/spinners/': `${base}/components/spinner/`,
    '/components/tooltips/': `${base}/components/tooltip/`,
  },
  outDir: '../_site',
  cacheDir: '../.cache/astro',
  vite: {
    cacheDir: '../.cache/vite',
    // lz-string (used by the engine's sandbox script) is a UMD/CJS package with no ESM
    // entry, and Vite's dep scanner doesn't reach the lazily-loaded sandbox script, so it
    // gets served raw and `import { compressToBase64 }` fails in dev. Force pre-bundling.
    optimizeDeps: { include: ['lz-string'] },
    plugins: [
      // Dev runs the library JS from js/src instead of the dist/js/coreui.esm.js
      // the engine aliases. dist only changes on `npm run js`, so the dev server
      // could pair stale JS with live-compiled SCSS — invisible in Chromium
      // (`interpolate-size` animates in CSS) and indistinguishable from a
      // Firefox-only bug. With the source alias a js/src edit reloads the page
      // the same way an scss edit does. `astro build` keeps the dist alias, so
      // the built docs still exercise the shipped artifact. A plugin `config`
      // result is merged over the engine's alias (Vite prepends it), which is
      // what lets this override win.
      {
        name: 'coreui-docs-dev-js-from-source',
        config(_, { command }) {
          return command === 'serve'
            ? { resolve: { alias: { '@coreui-docs-js': fileURLToPath(new URL('../js/src/index.ts', import.meta.url)) } } }
            : undefined
        }
      }
    ]
  },
  integrations: [...coreuiDocs({ libraryConfig: 'src/styles/_library-config.scss', strictFragments: true }), mdx()],
})
