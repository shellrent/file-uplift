// Validation and sizes of the selected files (GH-2): pure functions of js/src/util/.
import { describe, expect, it } from 'vitest'
import { dictionaries } from '../../js/src/util/labels.js'
import { formatNumber, formatSize, toKB } from '../../js/src/util/size.js'
import {
  acceptFor, DEFAULT_FILE_TYPE_SETTINGS, fileId, fileTypeSettings, needsDimensions, slug, validateCount,
  validateDimensions, validateFile
} from '../../js/src/util/validation.js'

const labels = dictionaries.en
const file = (name, size = 2048, type = '') => ({ name, size, type })
const check = (target, options = {}) => validateFile(target, { name: target.name, labels, locale: 'en-US', ...options })

describe('sizes', () => {
  it('converts bytes with bytesToKB, 1024 when it is missing or not positive', () => {
    expect(toKB(2048)).toBe(2)
    expect(toKB(2000, 1000)).toBe(2)
    expect(toKB(2048, 0)).toBe(2)
    expect(toKB(undefined)).toBe(0)
  })

  it('formats numbers with at most two decimals in the language of the component', () => {
    expect(formatNumber(1.236, 'en-US')).toBe('1.24')
    expect(formatNumber(1234.5, 'it-IT')).toBe('1234,5')
    expect(formatNumber(2, 'it-IT')).toBe('2')
  })

  it('formats sizes in the largest unit, or with fileSizeGetter', () => {
    expect(formatSize(0, { locale: 'en-US' })).toBe('0 B')
    expect(formatSize(1536, { locale: 'en-US' })).toBe('1.5 KB')
    expect(formatSize(1536 * 1024, { locale: 'it-IT' })).toBe('1,5 MB')
    expect(formatSize(1500, { locale: 'en-US', bytesToKB: 1000 })).toBe('1.5 KB')
    expect(formatSize('2048', { locale: 'en-US' })).toBe('2 KB')
    expect(formatSize('size', { locale: 'en-US' })).toBe('')
    expect(formatSize(10, { fileSizeGetter: bytes => `${bytes} bytes` })).toBe('10 bytes')
    expect(formatSize(1024 ** 10, { locale: 'en-US' })).toBe('1,048,576 YB')
  })
})

describe('names, identifiers and accept', () => {
  it('replaces the characters of the original in the names', () => {
    expect(slug('a[b]/c{d}:e;f#g%h=i(j)k*l+m?n\\o^p$q|r<s>t&u"v\'w.txt')).toBe('a_b__c_d__e_f_g_h_i_j_k_l_m_n_o_p_q_r_s_t_u_v_w.txt')
    expect(slug(null)).toBe('')
  })

  it('identifies a file by size and name', () => {
    expect(fileId(file('my file (1).txt', 12))).toBe('12-myfile1txt')
    expect(fileId({ name: 'b.txt', size: 3, webkitRelativePath: 'dir/b.txt' })).toBe('3-dirbtxt')
    expect(fileId(file('', 3))).toBeNull()
    expect(fileId(null)).toBeNull()
  })

  it('writes the extensions as accept', () => {
    expect(acceptFor(['jpg', '.PNG', ' ', 'pdf'])).toBe('.jpg,.PNG,.pdf')
    expect(acceptFor([])).toBeNull()
    expect(acceptFor(null)).toBeNull()
  })
})

describe('types', () => {
  const recognized = (type, name) => Object.keys(DEFAULT_FILE_TYPE_SETTINGS)
    .filter(key => !['object', 'other'].includes(key) && DEFAULT_FILE_TYPE_SETTINGS[key](type, name))

  it('recognizes the types of the original, without flash', () => {
    expect(recognized('image/png', 'a.png')).toEqual(['image'])
    expect(recognized('', 'a.JPG')).toEqual(['image'])
    expect(recognized('image/tiff', 'a.tif')).toEqual(['office'])
    expect(recognized('text/html', 'a.html')).toEqual(['html', 'text'])
    expect(recognized('text/plain', 'a.txt')).toEqual(['text'])
    expect(recognized('', 'a.json')).toEqual(['text'])
    expect(recognized('application/vnd.ms-excel', 'a.xls')).toEqual(['office'])
    expect(recognized('video/mp4', 'a.mp4')).toEqual(['video'])
    expect(recognized('audio/ogg', 'a.oga')).toEqual(['audio'])
    expect(recognized('audio/mpeg', 'a.mp3')).toEqual(['audio'])
    expect(recognized('application/pdf', 'a.bin')).toEqual(['pdf'])
    expect(recognized('', 'a.swf')).toEqual([])
    expect('flash' in DEFAULT_FILE_TYPE_SETTINGS).toBe(false)
    expect(DEFAULT_FILE_TYPE_SETTINGS.object()).toBe(true)
  })

  it('puts the rules of fileTypeSettings over the built-in ones', () => {
    const settings = fileTypeSettings({ image: (type, name) => name.endsWith('.webp'), archive: () => true, broken: 'no' })
    expect(settings.image('image/png', 'a.png')).toBe(false)
    expect(settings.image('', 'a.webp')).toBe(true)
    expect(settings.archive()).toBe(true)
    expect(settings.broken).toBeUndefined()
    expect(settings.pdf).toBe(DEFAULT_FILE_TYPE_SETTINGS.pdf)
    expect(fileTypeSettings(null)).toEqual(DEFAULT_FILE_TYPE_SETTINGS)
  })
})

describe('validateFile', () => {
  it('accepts a file without rules, and refuses an empty one as the original (minFileSize 0)', () => {
    expect(check(file('a.txt'))).toBeNull()
    expect(check(file('a.txt', 0))).toEqual({ key: 'msgSizeTooSmall', message: 'File "a.txt" (0 KB) is too small and must be larger than 0 KB.' })
    expect(check(file('a.txt', 0), { minFileSize: -1 })).toBeNull()
  })

  it('refuses an empty name', () => {
    expect(check(file('<>'), { name: '' })).toEqual({ key: 'msgInvalidFileName', message: 'Invalid or unsupported characters in file name "<>".' })
  })

  it('checks the sizes in kilobytes, with formatted numbers', () => {
    expect(check(file('big.bin', 3 * 1024 + 512), { maxFileSize: 3 })).toEqual({
      key: 'msgSizeTooLarge', message: 'File "big.bin" (3.5 KB) exceeds maximum allowed upload size of 3 KB.'
    })
    expect(check(file('big.bin', 3 * 1024), { maxFileSize: 3 })).toBeNull()
    expect(check(file('small.bin', 1024), { minFileSize: 1.5 }).message).toBe('File "small.bin" (1 KB) is too small and must be larger than 1.5 KB.')
    expect(check(file('big.bin', 3500), { maxFileSize: 3, bytesToKB: 1000, locale: 'it-IT', labels: dictionaries.it }).message)
      .toBe('Il file "big.bin" (3,5 KB) eccede la dimensione massima di caricamento di 3 KB.')
  })

  it('checks the types, and then not the extensions', () => {
    const options = { allowedFileTypes: ['image', 'pdf', 'unknown'], allowedFileExtensions: ['zip'] }
    expect(check(file('a.png', 10, 'image/png'), options)).toBeNull()
    expect(check(file('a.txt', 10, 'text/plain'), options)).toEqual({
      key: 'msgInvalidFileType', message: 'Invalid type for file "a.txt". Only "image, PDF, unknown" files are supported.'
    })
  })

  it('checks the extensions without types, case-insensitive', () => {
    const options = { allowedFileExtensions: ['jpg', '.png', 'tar.gz'] }
    expect(check(file('A.JPG'), options)).toBeNull()
    expect(check(file('b.png'), options)).toBeNull()
    expect(check(file('c.tar.gz'), options)).toBeNull()
    expect(check(file('d.jpg.exe'), options)).toEqual({
      key: 'msgInvalidFileExtension', message: 'Invalid extension for file "d.jpg.exe". Only "jpg, png, tar.gz" files are supported.'
    })
    expect(check(file('tarxgz'), { allowedFileExtensions: ['tar.gz'] }).key).toBe('msgInvalidFileExtension')
  })
})

describe('image dimensions', () => {
  const limits = { minImageWidth: 100, minImageHeight: 50, maxImageWidth: 400, maxImageHeight: 300 }
  const measure = (size, options = {}) => validateDimensions(size, { name: 'a.png', labels, ...limits, ...options })

  it('measures only images with a limit', () => {
    expect(needsDimensions(file('a.png', 1, 'image/png'), 'a.png', limits)).toBe(true)
    expect(needsDimensions(file('a.txt', 1, 'text/plain'), 'a.txt', limits)).toBe(false)
    expect(needsDimensions(file('a.png', 1, 'image/png'), 'a.png', {})).toBe(false)
    expect(needsDimensions(file('a.png', 1, 'image/png'), 'a.png', { maxImageWidth: 10, resizeImage: true })).toBe(false)
    expect(needsDimensions(file('a.png', 1, 'image/png'), 'a.png', { minImageWidth: 0 })).toBe(true)
  })

  it('checks minimum, then maximum width and height', () => {
    expect(measure({ width: 200, height: 100 })).toBeNull()
    expect(measure({ width: 99, height: 10 })).toEqual({ key: 'msgImageWidthSmall', message: 'Width of image file "a.png" must be at least 100 px.' })
    expect(measure({ width: 100, height: 49 }).key).toBe('msgImageHeightSmall')
    expect(measure({ width: 401, height: 301 }).key).toBe('msgImageWidthLarge')
    expect(measure({ width: 400, height: 301 }).message).toBe('Height of image file "a.png" cannot exceed 300 px.')
    // The image is resized before the upload (GH-8): only the minimum counts.
    expect(measure({ width: 4000, height: 3000 }, { resizeImage: true })).toBeNull()
  })
})

describe('validateCount', () => {
  const count = options => validateCount({ maxFileCount: 3, labels, ...options })

  it('allows any number without a maximum', () => {
    expect(validateCount({ selected: 100, stacked: 100, labels })).toEqual({ error: null, replace: false })
  })

  it('counts the files already waiting', () => {
    expect(count({ selected: 2, stacked: 1 })).toEqual({ error: null, replace: false })
    expect(count({ selected: 2, stacked: 2 })).toEqual({
      error: { key: 'msgFilesTooMany', message: 'Number of files selected for upload (4) exceeds maximum allowed limit of 3.' },
      replace: false
    })
  })

  it('replaces the old files with autoReplace, unless the new ones are too many', () => {
    expect(count({ selected: 2, stacked: 2, autoReplace: true })).toEqual({ error: null, replace: true })
    expect(count({ selected: 4, stacked: 0, autoReplace: true }).error.message)
      .toBe('Number of files selected for upload (4) exceeds maximum allowed limit of 3.')
  })
})
