import { plugin } from 'bun'
import { compileModule } from 'svelte/compiler'

const tsTranspiler = new Bun.Transpiler({ loader: 'ts' })

plugin({
  name: 'svelte-runes-module',
  setup(build) {
    build.onLoad({ filter: /\.svelte\.ts$/ }, async (args) => {
      const source = await Bun.file(args.path).text()
      const stripped = tsTranspiler.transformSync(source)
      const compiled = compileModule(stripped, {
        filename: args.path,
        generate: 'client',
        dev: false,
      })
      return {
        contents: compiled.js.code,
        loader: 'js',
      }
    })
  },
})

export const browserEnvReady = true
