# Migrating the Manager

Internal document, not part of the npm package: how the uses of bootstrap-fileinput 4.4.7 in
the Shellrent Manager map to File Uplift. The public [migration guide](migration.md) has the
general rules; the constraints are in the [project context](ai-project-context.md#use-in-the-manager).
The examples come from the code of the Manager on 2026-12-18; the adoption is
manager-shellrent#6020.

## What changes

| Where | Today | With File Uplift |
| --- | --- | --- |
| `FileField::getJsonConfig()` | JSON for `data-filefield` | JSON for `data-file-uplift-config` |
| `partials/view_engine_template/input/file.volt` | `data-filefield='…'` | `data-file-uplift-config='…'` |
| `PluginHandler.js` | Activator with options, texts and two handlers | A shorter activator, or none |
| `FormManager.js`, `creditnote-maker.js` | `input[data-filefield]`, `.fileinput('clear')` | `input[data-file-uplift-config]`, `.fileUplift('clear')` |
| `Web/views/invoice_image/index.volt` | `filebatchuploadcomplete` | `filebatchuploadcomplete.file-uplift` |
| `l10n/it.js`, `l10n/en.js` (`fileinput`) | Ten texts | Not needed, or in `labels` |
| `ControllerBase` of each module, `js-vendor-fileinput.js` | `fileinput.min.js` and its CSS | `file-uplift.jquery.min.js` and `themes/bootstrap/file-uplift.css` |

The server does not change: one file per request, under the name of the field, with the extra
data and `X-Requested-With: XMLHttpRequest`; `GenericSaveForm::importFile()` stays as it is.

## `FileField`

```php
// After: getJsonConfig()
$config = [
	'uploadUrl' => $this->UploadUrl,
	'maxFileCount' => $this->MultiUpload ? $this->MaxFiles : 1,
	'maxFileSize' => $this->MaxFileSize,
	'allowedFileExtensions' => $this->FileExtensions,
	'dropZoneEnabled' => $this->DropArea,
	'uploadExtraData' => (object) $this->ExtraData,
	'browseClass' => $this->BrowseButtonDefault ? 'btn btn-default' : 'btn btn-primary',
	'showUploadedThumbs' => false,
	'showPreview' => false,
	'showRemove' => false,
	'showUpload' => false,
	'autoUpload' => true,
	'clearOnUploadError' => true,
];
```

- **`(object)` on the extra data is needed.** Without `setExtraData()` PHP writes `[]`, and File
  Uplift throws `TypeError` because `uploadExtraData` is an object. bootstrap-fileinput
  accepted it.
- `setMaxFiles()`, `setMaxFileSize()`, `setFileExtensions()`, `setDropArea()`,
  `setExtraData()`, `setUploadUrl()` and `setBrowseButtonColorDefault()` keep their meaning.
- `maxFileSize` must be a number: `setMaxFileSize()` also accepts a numeric string, to be
  converted with `(float)`.
- `dropZoneEnabled` has no effect while `showPreview` is false, as today: the drop zone is in
  the preview. To offer it, set `showPreview` to true.
- `allowedFileExtensions` also limits the files that the dialog shows (`accept`).

```html
<!-- After: file.volt. The placeholder stays the text of the empty field -->
<input type="file" name="{{component.getName()}}[]" placeholder="{{component.getPlaceholder()}}"
  data-file-uplift-config='{{component.getJsonConfig()}}' {% if component.getMultiUpload() %}multiple{% endif %}>
```

## The activator in `PluginHandler`

```js
// Before
var data = $( this ).data( 'filefield' );
data.msgErrorClass = 'alert alert-danger dark';
data.previewFileIcon = '<i class="fa fa-file-text-o"></i>';
data.showRemove = false;
data.browseIcon = '<i class="fal fa-folder-open"></i>';
data.browseLabel = l10n.fileinput.browseButton;
data.msgSizeTooLarge = l10n.fileinput.msgSizeTooLarge;
// … seven more texts
$( this ).fileinput( data );
$( this ).on( 'filebatchselected', function() { $( this ).fileinput( 'upload' ); } );
$( this ).on( 'fileuploaderror', function( event, data, msg ) {
	$( this ).fileinput( 'clear' );
	UserMessage.error( typeof data.jqXHR.responseJSON != 'undefined' ? data.jqXHR.responseJSON.message : msg );
} );
```

```js
// After
activators.push( function( element ) {
	findElement( element, 'input[data-file-uplift-config]' ).fileUplift( {
		locale: document.documentElement.lang || 'it',
		// The routes answer an error with { message }: only that text is shown.
		parseResponse: function( answer ) {
			return answer.status >= 400 && answer.response && answer.response.message ? { error: answer.response.message } : null;
		}
	} );
} );
```

- The configuration comes from the attribute; the options of the activator go over it.
- **No `data-file-uplift` on the input.** With it, the automatic initialization would create
  the field at `DOMContentLoaded`, before the activator, whose options would not apply.
- `autoUpload` replaces the handler of `filebatchselected`, `clearOnUploadError` the `clear` of
  the handler of `fileuploaderror`.
- **The message.** The error box of the field shows it, also without previews, and
  announces it to screen readers: `UserMessage.error()` is not needed any more. To keep the
  toast as well, the message is in the event:

  ```js
  .on( 'fileuploaderror.file-uplift', function( event ) { UserMessage.error( event.message ); } )
  ```

- `msgErrorClass`, `browseIcon` and `previewFileIcon` can go: the Bootstrap variant of the
  theme draws the box and the icons. They still work with the classes of the Manager.
- `previewSettings`, `fileActionSettings`, `allowedPreviewTypes` and `showZoom` hid the parts
  of a preview that is not shown: they can go. `showZoom` was not even an option.

**Without an activator.** If the messages of `msgAjaxError` before the text of the server
are acceptable, `data-file-uplift` on the input is enough. For content loaded later,
`PluginHandler.active( el )` calls `fileUpliftJQuery.init( el )`, with the DOM element.

## Texts

The Italian and English texts are in the library. To keep those of the Manager, pass them in
the activator; the adapter moves them into `labels`:

```js
findElement( element, 'input[data-file-uplift-config]' ).fileUplift( {
	browseLabel: l10n.fileinput.browseButton,
	dropZoneTitle: l10n.fileinput.dropAreaText,
	msgCancelled: l10n.fileinput.msgCancelled,
	msgSizeTooLarge: l10n.fileinput.msgSizeTooLarge,
	msgFilesTooMany: l10n.fileinput.msgFilesTooMany,
	msgFileNotFound: l10n.fileinput.msgFileNotFound,
	msgFileSecured: l10n.fileinput.msgFileSecured,
	msgFileNotReadable: l10n.fileinput.msgFileNotReadable,
	msgInvalidFileType: l10n.fileinput.msgInvalidFileType,
	msgInvalidFileExtension: l10n.fileinput.msgInvalidFileExtension
} );
```

## `FormManager` and the page scripts

```js
// Before
$( form ).find( 'input[data-filefield]' ).each( function() { $( this ).fileinput( 'clear' ); } );
// After
$( form ).find( 'input[data-file-uplift-config]' ).fileUplift( 'clear' );
```

It is in `emptyFileField()`, in the two callbacks of the submit of `FormManager` and in
`creditnote-maker.js`. `clear` also stops an upload in progress.

Cathedral binds its handlers with the `on(event, selector, handler)` of jQuery: with the
adapter the events arrive there too, with the new name.

```
{# Before #}
newDataEvent('filebatchuploadcomplete', 'RefreshHandler.refreshAllComponents', ['s': 'input[data-filefield]'])
{# After #}
newDataEvent('filebatchuploadcomplete.file-uplift', 'RefreshHandler.refreshAllComponents', ['s': 'input[data-file-uplift-config]'])
```

## Order of the work

1. Load `file-uplift.jquery.min.js` after jQuery, and the CSS of the Bootstrap variant.
2. Change `FileField`, `file.volt`, the activator, `FormManager`, `creditnote-maker.js` and the
   view of the invoice images together: they share the attribute.
3. Check a form with one file, one with more files, one with extra data, an error of the
   server, a form reloaded in a panel and the page of the invoice images.
4. Remove `kartik-v-bootstrap-fileinput`, its webpack entry, the `fileinput` texts and its CSS.
