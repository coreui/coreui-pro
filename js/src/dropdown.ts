/**
 * --------------------------------------------------------------------------
 * CoreUI dropdown.ts
 * Licensed under MIT (https://github.com/coreui/coreui/blob/main/LICENSE)
 *
 * Dropdown is the v5 compatibility surface built on the Menu implementation:
 * the same engine, keyboard handling and dismissal, with the v5 class names,
 * events (`*.coreui.dropdown`), class-driven placement and the navbar/static
 * CSS hook preserved. The acceptance contract is the untouched v5 spec suite.
 * --------------------------------------------------------------------------
 */

import { type ReferenceElement } from '@floating-ui/dom'
import EventHandler from './dom/event-handler.js'
import Manipulator from './dom/manipulator.js'
import SelectorEngine from './dom/selector-engine.js'
import Menu, { type MenuConfig, type MenuSettings } from './menu.js'
import {
  defineJQueryPlugin, isRTL, isVisible, jQueryDispatch
} from './util/index.js'

/**
 * Constants
 */

const NAME = 'dropdown'
const DATA_KEY = 'coreui.dropdown'
const EVENT_KEY = `.${DATA_KEY}`
const DATA_API_KEY = '.data-api'

const EVENT_CLICK_DATA_API = `click${EVENT_KEY}${DATA_API_KEY}`
const EVENT_KEYDOWN_DATA_API = `keydown${EVENT_KEY}${DATA_API_KEY}`

const CLASS_NAME_DROPUP = 'dropup'
const CLASS_NAME_DROPEND = 'dropend'
const CLASS_NAME_DROPSTART = 'dropstart'
const CLASS_NAME_DROPUP_CENTER = 'dropup-center'
const CLASS_NAME_DROPDOWN_CENTER = 'dropdown-center'

const SELECTOR_NAVBAR = '.navbar'

const PLACEMENT_TOP = 'top-start'
const PLACEMENT_TOPEND = 'top-end'
const PLACEMENT_BOTTOM = 'bottom-start'
const PLACEMENT_BOTTOMEND = 'bottom-end'
const PLACEMENT_END = 'right-start'
const PLACEMENT_START = 'left-start'
const PLACEMENT_TOPCENTER = 'top'
const PLACEMENT_BOTTOMCENTER = 'bottom'

type DropdownConfig = MenuSettings

const Default: DropdownConfig = {
  ...Menu.Default,
  placement: null
}

const DefaultType: Record<string, string> = {
  ...Menu.DefaultType,
  placement: '(null|string)'
}

/**
 * Class definition
 */

class Dropdown extends Menu {
  declare ['constructor']: typeof Dropdown
  protected declare _inNavbar: boolean

  constructor(element?: string | Element | null, config?: Partial<DropdownConfig> | null) {
    super(element, config as Partial<MenuConfig>)

    this._inNavbar = this._detectNavbar()
  }

  // Getters
  static override get SELECTOR_DATA_TOGGLE(): string {
    return '[data-coreui-toggle="dropdown"]:not(.disabled):not(:disabled)'
  }

  static override get SELECTOR_HEADER(): string {
    return '.dropdown-header'
  }

  static override get SELECTOR_ITEM(): string {
    return '.dropdown-item'
  }

  static override get SELECTOR_MENU(): string {
    return '.dropdown-menu'
  }

  static override get SELECTOR_VISIBLE_ITEMS(): string {
    return '.dropdown-menu .dropdown-item:not(.disabled):not(:disabled)'
  }

  static override get Default(): DropdownConfig {
    return Default
  }

  static override get DefaultType(): Record<string, string> {
    return DefaultType
  }

  static override get NAME(): string {
    return NAME
  }

  // Overrides
  override update(): void {
    this._inNavbar = this._detectNavbar()
    super.update()
  }

  // Without a `placement` option the v5 dropdown derives its placement from
  // the wrapper classes and the `--cui-position` custom property.
  protected override _getPlacement(): string {
    if (this._config.placement) {
      return super._getPlacement()
    }

    const parentDropdown = this._parent
    const rtl = isRTL(this._element)

    if (parentDropdown.classList.contains(CLASS_NAME_DROPEND)) {
      return rtl ? PLACEMENT_START : PLACEMENT_END
    }

    if (parentDropdown.classList.contains(CLASS_NAME_DROPSTART)) {
      return rtl ? PLACEMENT_END : PLACEMENT_START
    }

    if (parentDropdown.classList.contains(CLASS_NAME_DROPUP_CENTER)) {
      return PLACEMENT_TOPCENTER
    }

    if (parentDropdown.classList.contains(CLASS_NAME_DROPDOWN_CENTER)) {
      return PLACEMENT_BOTTOMCENTER
    }

    // We need to trim the value because custom properties can also include spaces
    const isEnd = getComputedStyle(this._menu).getPropertyValue('--cui-position').trim() === 'end'

    if (parentDropdown.classList.contains(CLASS_NAME_DROPUP)) {
      return isEnd ? PLACEMENT_TOPEND : PLACEMENT_TOP
    }

    return isEnd ? PLACEMENT_BOTTOMEND : PLACEMENT_BOTTOM
  }

  // In a navbar (or with static display) the menu is positioned by the
  // dropdown CSS, which keys on this attribute — the engine stays out of it.
  protected override _createFloating(): void {
    if (this._isStatic()) {
      Manipulator.setDataAttribute(this._menu, 'popper', 'static')
      Manipulator.setDataAttribute(this._menu, 'placement', this._getPlacement())
      return
    }

    super._createFloating()
  }

  protected override async _updateFloatingPosition(referenceElement: ReferenceElement | null = null): Promise<void> {
    if (this._isStatic()) {
      Manipulator.setDataAttribute(this._menu, 'placement', this._getPlacement())
      return
    }

    return super._updateFloatingPosition(referenceElement)
  }

  protected override _sizesPanel(): boolean {
    return false
  }

  private _isStatic(): boolean {
    return this._inNavbar || this._config.display === 'static'
  }

  protected override _removeMenuAttributes(): void {
    super._removeMenuAttributes()
    Manipulator.removeDataAttribute(this._menu, 'popper')
  }

  // The v5 markup wraps items in `<li>`, so item discovery is descendant-based
  // rather than Menu's direct-child (`:scope >`) lookup.
  protected override _getItemsInMenu(menu: Element): HTMLElement[] {
    return SelectorEngine.find(this.constructor.SELECTOR_VISIBLE_ITEMS, menu)
      .filter(element => isVisible(element))
  }

  protected override _getLevelMenu(): Element {
    return this._menu
  }

  _detectNavbar(): boolean {
    return this._element.closest(SELECTOR_NAVBAR) !== null
  }

  // Static
  static jQueryInterface(this: any, config: any): void {
    return jQueryDispatch(this, Dropdown, config)
  }
}

/**
 * Data API implementation
 *
 * clearMenus is not re-registered here: Menu's document-level registration
 * iterates the open-instance registry, which the subclass shares.
 */

EventHandler.on(document, EVENT_KEYDOWN_DATA_API, Dropdown.SELECTOR_DATA_TOGGLE, event => Dropdown.dataApiKeydownHandler(event))
EventHandler.on(document, EVENT_KEYDOWN_DATA_API, Dropdown.SELECTOR_MENU, event => Dropdown.dataApiKeydownHandler(event))
EventHandler.on(document, EVENT_CLICK_DATA_API, Dropdown.SELECTOR_DATA_TOGGLE, event => Dropdown.dataApiClickHandler(event))

/**
 * jQuery
 */

defineJQueryPlugin(Dropdown)

export default Dropdown
export type { DropdownConfig }
