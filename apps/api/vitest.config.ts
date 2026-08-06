import swc from 'unplugin-swc'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.spec.ts', 'test/**/*.e2e-spec.ts'],
  },
  plugins: [
    /* Vitest transforms with esbuild, which does not implement
       `emitDecoratorMetadata` — so Nest's DI would see no constructor parameter
       types and every injected dependency would resolve to `undefined`. swc
       does implement it. `module.type` is pinned so a stray `.swcrc` further up
       the tree cannot change the output format underneath us. */
    swc.vite({
      module: { type: 'es6' },
      jsc: {
        /* `tsx` is on because the email templates are `.tsx`. Left off, swc
           parses `<Html>` as a type assertion and the failure surfaces as a
           syntax error pointing at the wrong token. */
        parser: { syntax: 'typescript', tsx: true, decorators: true },
        transform: {
          legacyDecorator: true,
          decoratorMetadata: true,
          react: { runtime: 'automatic' },
        },
      },
    }),
  ],
})
