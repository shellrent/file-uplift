import { describe, expect, it } from 'vitest'
import { answer, STORED_IMAGE } from '../../examples/mock-upload.mjs'

const request = (pathname, { method = 'POST', search = '', headers = { 'x-requested-with': 'XMLHttpRequest' }, form } = {}) =>
  answer({ method, pathname, query: new URLSearchParams(search), headers, form })

describe('mock upload routes', () => {
  it('ignores paths that are not mock routes', () => {
    expect(request('/examples/')).toBeNull()
  })

  it('accepts a file with the success answer of bootstrap-fileinput', () => {
    expect(request('/examples/api/upload')).toEqual({ status: 200, body: {}, delay: 0 })
  })

  it('answers the two error conventions', () => {
    expect(request('/examples/api/upload-error').body).toEqual({ error: 'The server refused the file.' })
    expect(request('/examples/api/upload-failure')).toMatchObject({ status: 500, body: { message: 'Upload failed on the server.' } })
  })

  it('requires POST and the X-Requested-With header', () => {
    expect(request('/examples/api/upload', { method: 'GET' }).status).toBe(405)
    expect(request('/examples/api/upload', { headers: {} }).status).toBe(400)
  })

  it('limits the delay', () => {
    expect(request('/examples/api/upload', { search: 'delay=800' }).delay).toBe(800)
    expect(request('/examples/api/upload', { search: 'delay=99999' }).delay).toBe(5000)
    expect(request('/examples/api/upload', { search: 'delay=-5' }).delay).toBe(0)
  })

  it('echoes the fields, the files and the headers received (GH-3)', () => {
    const form = { fields: { ticket: ['42'] }, files: [{ field: 'docs[]', name: 'a.txt', size: 3 }] }
    expect(request('/examples/api/upload-echo', { form, headers: { 'x-requested-with': 'XMLHttpRequest', 'x-file-uplift-test': 'yes' } }).body)
      .toEqual({ ...form, headers: { 'x-requested-with': 'XMLHttpRequest', 'x-file-uplift-test': 'yes' } })
    expect(request('/examples/api/upload-echo').body).toEqual({ fields: {}, files: [], headers: { 'x-requested-with': 'XMLHttpRequest', 'x-file-uplift-test': null } })
  })

  it('answers a refused batch, a body that is not JSON, a closed connection and a slow read (GH-3)', () => {
    expect(request('/examples/api/upload-batch-error').body).toEqual({ error: 'The second file was refused.', errorkeys: [1] })
    expect(request('/examples/api/upload-invalid')).toMatchObject({ status: 200, text: 'Not JSON' })
    expect(request('/examples/api/upload-network')).toMatchObject({ close: true })
    expect(request('/examples/api/upload-slow')).toMatchObject({ status: 200, body: {}, slow: true })
  })

  it('answers an upload with the preview of the stored files, and the deletes (GH-7)', () => {
    const form = { fields: {}, files: [{ field: 'docs[]', name: 'a.txt', size: 3 }] }
    const preview = request('/examples/api/upload-preview', { form }).body
    expect(preview.initialPreview).toEqual([STORED_IMAGE])
    expect(preview.initialPreviewConfig).toEqual([{ caption: 'a.txt', size: 3, key: 'stored-1-a.txt', url: '/examples/api/delete', downloadUrl: STORED_IMAGE, filename: 'a.txt' }])
    expect(preview.initialPreviewAsData).toBe(true)
    expect(request('/examples/api/delete', { form: { fields: { key: ['7'] }, files: [] } }).body).toEqual({ deleted: '7' })
    expect(request('/examples/api/delete').body).toEqual({ deleted: null })
    expect(request('/examples/api/delete-error').body).toEqual({ error: 'The file could not be deleted.' })
  })
})
