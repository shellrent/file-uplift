// The hand-written declarations of types/ follow the code (GH-10): every option, label,
// public method, static member and event has its declaration, and nothing is declared that
// the code does not have. tests/types/ compiles them.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import * as api from '../../js/index.esm.js'
import { actionSettings } from '../../js/src/preview/list.js'
import { dictionaries } from '../../js/src/util/labels.js'

const { FileUplift } = api
const read = name => readFileSync(new URL(`../../types/${name}`, import.meta.url), 'utf8')
const declarations = read('index.d.ts')
const sorted = values => [...new Set(values)].sort()

/** The names declared at the first level of an interface or class. */
const members = head => {
  const start = declarations.indexOf(`${head} {\n`)
  expect(start, `${head} not found`).toBeGreaterThan(-1)
  const body = declarations.slice(start, declarations.indexOf('\n}', start))
  return sorted([...body.matchAll(/^ {2}(?:static (?:readonly )?)?([A-Za-z]\w*)\??[:(<]/gm)].map(match => match[1]))
}
const union = name => [...declarations.match(new RegExp(`export type ${name} = ([^\\n]+)`))[1].matchAll(/'(\w+)'/g)].map(match => match[1])
const visible = names => names.filter(name => !name.startsWith('_') && !['constructor', 'length', 'name', 'prototype'].includes(name))
const chain = (value, end) => (value && value !== end ? [...Object.getOwnPropertyNames(value), ...chain(Object.getPrototypeOf(value), end)] : [])

describe('type declarations', () => {
  it('declare every option, label and action of the frames', () => {
    expect(members('export interface FileUpliftOptions')).toEqual(sorted(Object.keys(FileUplift.Default)))
    expect(members('export interface FileUpliftLabels')).toEqual(sorted(Object.keys(dictionaries.en)))
    expect(members('export interface FileUpliftActionSettings')).toEqual(sorted(Object.keys(actionSettings({}))))
  })

  it('declare every public method and static member', () => {
    const methods = visible(chain(FileUplift.prototype, Object.prototype))
    const statics = visible(chain(FileUplift, Function.prototype))
    expect(members('export declare class FileUplift').filter(name => name !== 'constructor')).toEqual(sorted([...methods, ...statics]))
    for (const name of Object.keys(api)) {
      expect(declarations).toMatch(new RegExp(`export (?:declare const|declare class|declare function) ${name}\\b`))
    }
    // The plugin names every method too.
    const plugin = read('jquery.d.ts')
    expect(methods.filter(name => !plugin.includes(`'${name}'`))).toEqual([])
  })

  it('declare every event with its payload', () => {
    expect(union('FileUpliftEventName')).toEqual([...FileUplift.EVENTS])
    expect(union('FileUpliftBeforeEventName')).toEqual([...FileUplift.BEFORE_EVENTS])
    expect(members('export interface FileUpliftPayloadMap')).toEqual(sorted(FileUplift.EVENTS))
    const start = declarations.indexOf('export interface FileUpliftPayloadMap')
    const before = [...declarations.slice(start).matchAll(/^ {2}(\w+): .*FileUpliftBeforePayload/gm)].map(match => match[1])
    expect(sorted(before)).toEqual(sorted(FileUplift.BEFORE_EVENTS))
    expect(declarations).toMatch(/interface HTMLElementEventMap extends FileUpliftEventMap/)
  })
})
