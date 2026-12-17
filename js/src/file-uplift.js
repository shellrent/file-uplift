import BaseComponent from './base-component.js'
import { listenShared, registerComponent } from './data-api.js'
import { BEFORE_EVENTS, EVENTS, triggerBefore, triggerEvent } from './events.js'
import { Default, DefaultType } from './options.js'
import { validateLabels } from './util/labels.js'

/**
 * Constants
 */

const NAME = 'file-uplift'

/**
 * Class definition
 */

class FileUplift extends BaseComponent {
  constructor(element, config) {
    super(element, config)
    if (!this._element) {
      return
    }
    // The listeners shared by every instance exist from the first one (GH-1).
    listenShared()
    // No interface yet (GH-2): the view is empty, but registration, replacement of a
    // previous instance and dispose() go through the same path as the later view.
    this._renderView(this._config)
  }

  // Getters
  static get Default() {
    return Default
  }

  static get DefaultType() {
    return DefaultType
  }

  static get NAME() {
    return NAME
  }

  /** The names of the events, without the `.file-uplift` suffix. */
  static get EVENTS() {
    return EVENTS
  }

  /** The events that a handler can cancel with preventDefault(). */
  static get BEFORE_EVENTS() {
    return BEFORE_EVENTS
  }

  // Private
  _getConfig(config) {
    // Checked before reading the markup: nothing is read or changed on another element.
    const source = this._source
    if (source?.localName !== 'input' || source.type !== 'file') {
      throw new TypeError('File Uplift requires an <input type="file"> element.')
    }
    return super._getConfig(config)
  }

  _validateConfig(config) {
    return validateLabels(config)
  }

  _prepareView() {}

  _buildView() {}

  _applyHostState() {}

  _bindView() {}

  _trigger(name, payload) {
    return triggerEvent(this._eventTarget(), this.constructor.EVENT_KEY, name, payload)
  }

  _triggerBefore(name, payload) {
    return triggerBefore(this._eventTarget(), this.constructor.EVENT_KEY, name, payload)
  }
}

registerComponent(FileUplift)

export default FileUplift
