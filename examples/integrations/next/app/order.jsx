'use client'

import { useEffect, useRef, useState } from 'react'
import { FileUplift } from '@shellrent/file-uplift'

export default function OrderForm() {
  const photos = useRef(null)
  const attachment = useRef(null)
  const [value, setValue] = useState('')
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    if (!visible) return
    // The component changes the DOM around the fields: React renders them once and
    // leaves them alone, the effect creates the instances and disposes them on unmount.
    const input = photos.current
    const instances = [
      new FileUplift(input, { uploadUrl: '/upload', autoUpload: true }),
      new FileUplift(attachment.current, { showPreview: false })
    ]
    const onUploaded = event => setValue(`Uploaded: ${event.file.name}`)
    input.addEventListener(FileUplift.eventName('fileuploaded'), onUploaded)
    return () => {
      input.removeEventListener(FileUplift.eventName('fileuploaded'), onUploaded)
      instances.forEach(instance => instance.dispose())
    }
  }, [visible])
  return <>
    <button type="button" onClick={() => setVisible(current => !current)}>Show/hide form</button>
    {visible && <form id="order" action="/submit" method="post" encType="multipart/form-data">
      <div>
        <label htmlFor="photos">Photos</label>
        <input ref={photos} id="photos" type="file" name="photos[]" multiple />
        <label htmlFor="document">Document</label>
        <input ref={attachment} id="document" type="file" name="document" />
      </div>
      <button type="submit">Send</button><button type="reset">Reset</button>
    </form>}
    <output id="value" aria-live="polite">{value}</output>
  </>
}
