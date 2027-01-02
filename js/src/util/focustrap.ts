/**
 * --------------------------------------------------------------------------
 * CoreUI util/focustrap.ts
 * Licensed under MIT (https://github.com/coreui/coreui/blob/main/LICENSE)
 *
 * This is a modified version of the Bootstrap's util/focustrap.ts
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 * --------------------------------------------------------------------------
 */

import Config from './config.js'
import { guardFocus } from './focus.js'

/**
 * Constants
 */

const NAME = 'focustrap'

const Default: FocusTrapConfig = {
  additionalElement: null,
  autofocus: true,
  trapElement: null // The element to trap focus inside of
}

const DefaultType = {
  additionalElement: '(element|null|undefined)',
  autofocus: 'boolean',
  trapElement: 'element'
}

/**
 * Types
 */

type FocusTrapConfig = {
  additionalElement: HTMLElement | null
  autofocus: boolean
  trapElement: HTMLElement | null
}

/**
 * Class definition
 */

class FocusTrap extends Config {
  protected declare _config: FocusTrapConfig
  protected declare _releaseFocus: (() => void) | null

  constructor(config?: Partial<FocusTrapConfig> | null) {
    super()
    this._config = this._getConfig(config) as FocusTrapConfig
    this._releaseFocus = null
  }

  // Getters
  static override get Default(): FocusTrapConfig {
    return Default
  }

  static override get DefaultType(): Record<string, string> {
    return DefaultType
  }

  static override get NAME(): string {
    return NAME
  }

  // Public
  activate(): void {
    if (this._releaseFocus) {
      return
    }

    const { additionalElement, trapElement } = this._config

    if (this._config.autofocus) {
      trapElement!.focus()
    }

    const regions = [trapElement!]

    if (additionalElement && !trapElement!.contains(additionalElement) && !additionalElement.contains(trapElement!)) {
      regions.push(additionalElement)
    }

    this._releaseFocus = guardFocus(regions)
  }

  deactivate(): void {
    this._releaseFocus?.()
    this._releaseFocus = null
  }
}

export default FocusTrap
