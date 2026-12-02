/*!
 * Reads the config type a consumer sees for each component exported from
 * `js/src/index.ts`, the second constructor parameter, through the TypeScript
 * checker, and answers which value categories an option's type takes.
 * Copyright 2026 The CoreUI Team (https://github.com/orgs/coreui/people)
 * Licensed under MIT (https://github.com/coreui/coreui/blob/main/LICENSE)
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import ts from 'typescript'

export const CATEGORIES = ['array', 'boolean', 'date', 'element', 'function', 'null', 'number', 'object', 'string']

const FLAGS = {
  boolean: ts.TypeFlags.BooleanLike,
  null: ts.TypeFlags.Null,
  number: ts.TypeFlags.NumberLike,
  string: ts.TypeFlags.StringLike,
  undefined: ts.TypeFlags.Undefined
}

// eslint-disable-next-line no-bitwise
const hasFlag = (type, flag) => (type.flags & flag) !== 0

export function loadConfigTypes(root) {
  const sourcePath = path.join(root, 'js/src')
  const index = fs.readFileSync(path.join(sourcePath, 'index.ts'), 'utf8')
  const components = [...index.matchAll(/export \{ default as (\w+) \} from '\.\/([\w-]+)\.js'/g)]
    .map(([, name, file]) => ({ name, file: path.join(sourcePath, `${file}.ts`), module: file }))

  const probeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'coreui-config-types-'))
  const probeFile = path.join(probeDir, 'probe.ts')

  fs.writeFileSync(probeFile, [
    ...components.map(({ name, file }) => `import ${name} from '${file.replace(/\.ts$/, '.js').replaceAll('\\', '/')}'`),
    ...components.map(({ name }) => `export type ${name}Options = NonNullable<ConstructorParameters<typeof ${name}>[1]>`),
    'export declare const sampleArray: any[]',
    'export declare const sampleDate: Date',
    'export declare const sampleElement: Element',
    'export declare const sampleFunction: (...args: any[]) => any',
    'export declare const sampleObject: {}'
  ].join('\n'))

  const { config } = ts.readConfigFile(path.join(root, 'tsconfig.json'), ts.sys.readFile)
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, root)
  const program = ts.createProgram([probeFile], { ...options, noEmit: true })
  const checker = program.getTypeChecker()
  const probe = program.getSourceFile(probeFile)
  const exported = new Map(checker.getExportsOfModule(checker.getSymbolAtLocation(probe)).map(symbol => [symbol.name, symbol]))
  const valueTypeOf = name => checker.getTypeOfSymbolAtLocation(exported.get(name), probe)

  fs.rmSync(probeDir, { recursive: true, force: true })

  const samples = {
    array: valueTypeOf('sampleArray'),
    date: valueTypeOf('sampleDate'),
    element: valueTypeOf('sampleElement'),
    function: valueTypeOf('sampleFunction'),
    object: valueTypeOf('sampleObject')
  }

  const isOpen = type => (type.isUnion() ? type.types : [type])
    .some(part => hasFlag(part, ts.TypeFlags.Any) || hasFlag(part, ts.TypeFlags.Unknown))

  const accepts = (type, category) => {
    if (isOpen(type)) {
      return true
    }

    const parts = type.isUnion() ? type.types : [type]

    if (FLAGS[category]) {
      return parts.some(part => hasFlag(part, FLAGS[category]))
    }

    // A closed object shape such as `{ show, hide }` is a narrower object, not a missing one
    if (category === 'object' && parts.some(part => hasFlag(part, ts.TypeFlags.Object) && !checker.isArrayType(part) && part.getCallSignatures().length === 0)) {
      return true
    }

    return checker.isTypeAssignableTo(samples[category], type)
  }

  const categoryOf = part => {
    const members = part.isIntersection() ? part.types : [part]

    for (const [category, flag] of Object.entries(FLAGS)) {
      if (members.some(member => hasFlag(member, flag))) {
        return category
      }
    }

    if (checker.isArrayType(part) || checker.isTupleType(part)) {
      return 'array'
    }

    if (part.getCallSignatures().length > 0) {
      return 'function'
    }

    if (checker.isTypeAssignableTo(part, samples.element)) {
      return 'element'
    }

    if (checker.isTypeAssignableTo(part, samples.date)) {
      return 'date'
    }

    return 'object'
  }

  const categoriesOf = type => {
    if (isOpen(type)) {
      return null
    }

    const parts = type.isUnion() ? type.types : [type]
    const found = new Set(parts.map(part => categoryOf(part)))

    return CATEGORIES.filter(category => found.has(category))
  }

  const literalsOf = type => {
    const parts = (type.isUnion() ? type.types : [type]).filter(part => hasFlag(part, ts.TypeFlags.StringLike))

    return parts.length > 0 && parts.every(part => part.isStringLiteral()) ? parts.map(part => part.value).toSorted() : null
  }

  const optionType = (name, key) => {
    const optionsType = checker.getDeclaredTypeOfSymbol(exported.get(`${name}Options`))
    const property = optionsType.getProperty(key)

    if (property) {
      return checker.getTypeOfSymbol(property)
    }

    return checker.getIndexInfosOfType(optionsType).find(info => hasFlag(info.keyType, ts.TypeFlags.String))?.type ?? null
  }

  return {
    accepts,
    categoriesOf,
    literalsOf,
    components,
    optionType,
    typeToString: type => checker.typeToString(type)
  }
}
