import { describe, expect, it } from 'vitest'
import Config from '../../js/src/util/config.js'
import Data from '../../js/src/dom/data.js'
import Manipulator from '../../js/src/dom/manipulator.js'
import FileUplift from '../../js/src/file-uplift.js'
import { Default, DefaultType, OPTION_GROUPS } from '../../js/src/options.js'

// A minimal element for the markup readers, without a DOM.
const element = (attributes = {}, { localName = 'input', type = 'file' } = {}) => {
  const dataset = {}
  for (const [name, value] of Object.entries(attributes)) {
    dataset[name.replace(/^data-/, '').replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())] = value
  }
  return { nodeType: 1, localName, type, dataset, getAttribute: name => attributes[name] ?? null }
}

// The configuration of a FileUplift on that element, as the constructor computes it.
const configOf = (source, config) => Object.assign(Object.create(FileUplift.prototype), { _source: source })._getConfig(config)

class Sample extends Config {
  static get Default() { return { format: 'd/m/Y', name: null, required: true } }
  static get DefaultType() { return { format: 'string', name: '(string|null)', required: 'boolean' } }
  static get NAME() { return 'sample' }
}

describe('configuration', () => {
  it('merges defaults, JSON in data-file-uplift-config, single attributes and JavaScript, in this order', () => {
    const source = element({
      'data-file-uplift': '',
      'data-file-uplift-config': '{"locale":"en-US","maxFileCount":2,"labels":{"browseLabel":"From JSON"},"uploadUrl":"/json"}',
      'data-file-uplift-locale': 'it-IT',
      'data-file-uplift-upload-url': '/attribute'
    })
    expect(configOf(source)).toEqual({
      ...Default, locale: 'it-IT', maxFileCount: 2, uploadUrl: '/attribute', labels: { browseLabel: 'From JSON' }
    })
    expect(configOf(source, { locale: 'fr-FR', uploadUrl: '/script', labels: {} }))
      .toEqual({ ...Default, locale: 'fr-FR', maxFileCount: 2, uploadUrl: '/script' })
    // The activation attribute is not an option.
    expect(Manipulator.getDataAttributes(source)).toEqual({ locale: 'it-IT', uploadUrl: '/attribute' })
  })

  it('normalizes the attribute values: booleans, numbers, null and JSON', () => {
    const source = element({
      'data-file-uplift-show-preview': 'false',
      'data-file-uplift-max-file-size': '9000',
      'data-file-uplift-upload-url': 'null',
      'data-file-uplift-allowed-file-extensions': '["pdf","png"]',
      'data-file-uplift-upload-extra-data': '{"id":"%QUERY"}',
      'data-file-uplift-initial-caption': '50%'
    })
    expect(configOf(source)).toMatchObject({
      showPreview: false, maxFileSize: 9000, uploadUrl: null, allowedFileExtensions: ['pdf', 'png'],
      uploadExtraData: { id: '%QUERY' }, initialCaption: '50%'
    })
  })

  it('reads an empty attribute as the presence of the option, as for HTML boolean attributes', () => {
    const source = element({ 'data-file-uplift-auto-upload': '', 'data-file-uplift-upload-url': '', 'data-file-uplift-initial-caption': '' })
    expect(configOf(source)).toMatchObject({ autoUpload: true, uploadUrl: null, initialCaption: '' })
    const sample = new Sample()
    const markup = element({ 'data-file-uplift-format': '', 'data-file-uplift-name': '', 'data-file-uplift-required': '' })
    expect(sample._mergeConfigObj({}, markup)).toEqual({ format: '', name: null, required: true })
    // An empty value for an option that accepts neither null nor a string fails the type check.
    expect(() => configOf(element({ 'data-file-uplift-labels': '' }))).toThrow(/Option "labels" provided type "null"/)
  })

  it('throws a clear error for data-file-uplift-config that is not a JSON object', () => {
    expect(configOf(element({ 'data-file-uplift-config': '' }))).toEqual(Default)
    expect(configOf(element({ 'data-file-uplift-config': '  ' }))).toEqual(Default)
    expect(() => configOf(element({ 'data-file-uplift-config': '{"locale":' }))).toThrow(TypeError)
    expect(() => configOf(element({ 'data-file-uplift-config': "{'locale':'it-IT'}" }))).toThrow(/data-file-uplift-config attribute does not contain valid JSON/)
    for (const value of ['[]', '"it-IT"', '42', 'null', 'true']) {
      expect(() => configOf(element({ 'data-file-uplift-config': value }))).toThrow(/must contain a JSON object/)
    }
  })

  it('keeps the sanitizer options out of the markup', () => {
    const source = element({
      'data-file-uplift-config': '{"sanitize":false,"allowList":{},"locale":"it-IT"}',
      'data-file-uplift-sanitize-fn': 'untrusted'
    })
    expect(new Config()._mergeConfigObj({}, source)).toEqual({ locale: 'it-IT' })
    expect(configOf(source)).toMatchObject({ sanitize: true, sanitizeFn: null, allowList: Default.allowList })
  })

  it('checks the types of the merged configuration', () => {
    expect(() => configOf(element({ 'data-file-uplift-locale': '42' }))).toThrow(/FILE-UPLIFT: Option "locale" provided type "number" but expected type "string"/)
    expect(() => configOf(element(), { maxFileCount: '3' })).toThrow(/Option "maxFileCount" provided type "string"/)
    expect(() => configOf(element(), { allowedFileExtensions: 'pdf' })).toThrow(/Option "allowedFileExtensions"/)
    expect(() => configOf(element(), { uploadExtraData: null })).toThrow(/Option "uploadExtraData"/)
    // A value of the wrong type in the markup can be replaced from JavaScript.
    expect(configOf(element({ 'data-file-uplift-locale': '42' }), { locale: 'it-IT' }).locale).toBe('it-IT')
    // Functions, elements and the values of the later tasks pass the check without doing anything yet.
    const getter = () => ''
    const caption = { nodeType: 1 }
    expect(configOf(element(), { fileSizeGetter: getter, elCaptionText: caption, uploadExtraData: () => ({}), allowedPreviewTypes: false }))
      .toMatchObject({ fileSizeGetter: getter, elCaptionText: caption, allowedPreviewTypes: false })
    expect(() => configOf(element(), { labels: { missing: 'x' } })).toThrow(RangeError)
    expect(() => configOf(element(), { locale: 'not a locale' })).toThrow(RangeError)
    expect(new Sample()._getConfig({ format: 'x' })).toEqual({ format: 'x', name: null, required: true })
    expect(() => new Sample()._getConfig({ required: 'yes' })).toThrow(/SAMPLE: Option "required"/)
    expect(() => Config.NAME).toThrow(Error)
  })

  it('accepts only <input type="file">, before reading the markup', () => {
    const json = { 'data-file-uplift-config': '{broken' }
    for (const [localName, type] of [['input', 'text'], ['input', 'hidden'], ['input', ''], ['div', 'file'], ['select', 'file']]) {
      expect(() => configOf(element(json, { localName, type }))).toThrow(/requires an <input type="file"> element/)
    }
    expect(() => configOf(null)).toThrow(TypeError)
  })
})

describe('option catalogue', () => {
  it('declares a type for every option, by group, without duplicates', () => {
    expect(Object.keys(DefaultType).sort()).toEqual(Object.keys(Default).sort())
    const grouped = Object.values(OPTION_GROUPS).flat()
    expect(new Set(grouped).size).toBe(grouped.length)
    expect(grouped.sort()).toEqual(Object.keys(Default).sort())
    expect(FileUplift.Default).toBe(Default)
    expect(FileUplift.DefaultType).toBe(DefaultType)
  })

  it('keeps the option names of bootstrap-fileinput and leaves out what is replaced', () => {
    for (const name of ['uploadUrl', 'uploadAsync', 'uploadExtraData', 'maxFileCount', 'maxFileSize', 'allowedFileExtensions',
      'dropZoneEnabled', 'browseClass', 'showUploadedThumbs', 'allowedPreviewTypes', 'previewSettings', 'initialPreview',
      'resizeImage', 'maxTotalFileCount', 'enableResumableUpload', 'autoUpload', 'locale', 'labels']) {
      expect(Object.hasOwn(Default, name), name).toBe(true)
    }
    for (const name of ['language', 'theme', 'rtl', 'purifyHtml', 'ajaxSettings', 'ajaxDeleteSettings', 'mergeAjaxCallbacks',
      'mergeAjaxDeleteCallbacks', 'browseLabel', 'msgSizeTooLarge', 'dropZoneTitle']) {
      expect(Object.hasOwn(Default, name), name).toBe(false)
    }
  })

  it('shares frozen defaults, so that no instance changes them for the others', () => {
    expect(Object.isFrozen(Default)).toBe(true)
    expect(Object.isFrozen(Default.disabledPreviewExtensions)).toBe(true)
    expect(Object.isFrozen(Default.allowList.a)).toBe(true)
    const config = configOf(element(), { maxFileCount: 1 })
    expect(Object.isFrozen(config)).toBe(false)
    expect(() => Default.rotatableFileExtensions.push('bmp')).toThrow(TypeError)
  })
})

describe('instance registry', () => {
  it('keeps one component per element and frees the element when it is removed', () => {
    const target = {}
    const instance = {}
    Data.set(target, 'file-uplift', instance)
    expect(Data.get(target, 'file-uplift')).toBe(instance)
    expect(Data.get(target, 'other')).toBeNull()
    expect(Data.get({}, 'file-uplift')).toBeNull()
    expect(() => Data.set(target, 'other', {})).toThrow(/File Uplift allows only one component per element/)
    expect(() => Data.assertAvailable(target, 'file-uplift')).not.toThrow()
    Data.remove(target, 'file-uplift')
    Data.remove(target, 'file-uplift')
    expect(Data.get(target, 'file-uplift')).toBeNull()
    expect(() => Data.set(target, 'other', {})).not.toThrow()
    Data.remove(target, 'other')
  })
})
