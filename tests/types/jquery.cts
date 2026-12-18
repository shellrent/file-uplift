import $ = require('jquery')
import adapter = require('@shellrent/file-uplift/jquery')
adapter.registerJQuery($)
$('#document').fileUplift('refresh', { maxFileCount: 2 })
