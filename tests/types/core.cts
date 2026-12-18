import api = require('@shellrent/file-uplift')
const instance = new api.FileUplift('#document', { uploadUrl: '/upload' })
const refreshed: boolean = instance.refresh({ maxFileCount: 2 })
// @ts-expect-error Unknown option.
instance.refresh({ maxFiles: 2 })
api.init()
void [refreshed, api.VERSION]
