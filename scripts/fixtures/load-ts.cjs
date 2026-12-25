// Runs the app's own TypeScript in the check scripts: no build, no copies of the logic.
//   const load = require('./fixtures/load-ts.cjs')({ 'next/headers': { cookies } })
//   const { readCatalogue } = load('server/catalogue.ts')
// Paths are from the repo root. Stubs replace packages that only work inside Next.
const fs = require('node:fs')
const Module = require('node:module')
const path = require('node:path')
const ts = require('typescript')

const root = path.resolve(__dirname, '..', '..')
const compilerOptions = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, resolveJsonModule: true }

module.exports = function loader(stubs = {}) {
  const loaded = new Map()
  const packages = { 'server-only': {}, ...stubs }
  function load(file) {
    const filename = path.resolve(root, file)
    if (loaded.has(filename)) return loaded.get(filename).exports
    const mod = new Module(filename, module)
    mod.filename = filename
    mod.paths = Module._nodeModulePaths(path.dirname(filename))
    mod.require = name => name in packages ? packages[name]
      : name.startsWith('.') && !path.extname(name) ? load(path.resolve(path.dirname(filename), name + '.ts'))
        : Module.createRequire(filename)(name)
    loaded.set(filename, mod)
    mod._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions }).outputText, filename)
    return mod.exports
  }
  return load
}
