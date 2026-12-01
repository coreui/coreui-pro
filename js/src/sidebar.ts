/**
 * --------------------------------------------------------------------------
 * CoreUI sidebar.ts
 * Licensed under MIT (https://github.com/coreui/coreui/blob/main/LICENSE)
 * --------------------------------------------------------------------------
 */

import DialogBase from './dialog-base.js'
import { onDocumentReady } from './util/component-functions.js'
import type { ComponentConfig } from './util/config.js'
import EventHandler from './dom/event-handler.js'
import Manipulator from './dom/manipulator.js'
import SelectorEngine from './dom/selector-engine.js'
import { defineJQueryPlugin, isDisabled, jQueryDispatch } from './util/index.js'
import { resolveDialogElement } from './util/legacy-markup.js'

/**
 * ------------------------------------------------------------------------
 * Constants
 * ------------------------------------------------------------------------
 */

const NAME = 'sidebar'
const DATA_KEY = 'coreui.sidebar'
const EVENT_KEY = `.${DATA_KEY}`
const DATA_API_KEY = '.data-api'

const Default = {}

const DefaultType = {}

const ATTRIBUTES_NAME = ['aria-label', 'aria-labelledby', 'aria-describedby']

const CLASS_NAME_HIDE = 'hide'
const CLASS_NAME_SIDEBAR_NARROW = 'sidebar-narrow'
const CLASS_NAME_SIDEBAR_OVERLAID = 'sidebar-overlaid'
const CLASS_NAME_SIDEBAR_NARROW_UNFOLDABLE = 'sidebar-narrow-unfoldable'

const EVENT_HIDE = `hide${EVENT_KEY}`
const EVENT_HIDDEN = `hidden${EVENT_KEY}`
const EVENT_RESIZE = `resize${EVENT_KEY}`
const EVENT_SHOW = `show${EVENT_KEY}`
const EVENT_SHOWN = `shown${EVENT_KEY}`
const EVENT_CLICK_DATA_API = `click${EVENT_KEY}${DATA_API_KEY}`
const EVENT_LOAD_DATA_API = `load${EVENT_KEY}${DATA_API_KEY}`

const SELECTOR_DATA_CLOSE = '[data-coreui-close="sidebar"]'
const SELECTOR_DATA_TOGGLE = '[data-coreui-toggle="narrow"], [data-coreui-toggle="unfoldable"]'
const SELECTOR_DATA_TOGGLE_SIDEBAR = '[data-coreui-toggle="sidebar"]'
const SELECTOR_NAV_LINK = '.nav-link:not(.nav-group-toggle, .disabled)'

const SELECTOR_SIDEBAR = '.sidebar'

/**
 * ------------------------------------------------------------------------
 * Class Definition
 * ------------------------------------------------------------------------
 */

class Sidebar extends DialogBase {
  protected declare _narrow: boolean
  protected declare _unfoldable: boolean
  protected declare _closingInline: boolean
  protected declare _mobile: boolean
  protected declare _names: Array<[string, string | null]> | null
  protected declare _resizeHandler: () => void

  constructor(element?: string | Element | null, config?: ComponentConfig | null) {
    super(resolveDialogElement(element, NAME), config)

    this._narrow = this._element.classList.contains(CLASS_NAME_SIDEBAR_NARROW)
    this._unfoldable = this._element.classList.contains(CLASS_NAME_SIDEBAR_NARROW_UNFOLDABLE)
    this._closingInline = false
    this._mobile = this._isMobile()
    this._names = null
    this._resizeHandler = () => {
      const mobile = this._isMobile()

      if (mobile !== this._mobile) {
        this._mobile = mobile

        if (this._element.open) {
          this._closeInline()
        }
      }

      this._syncSemantics()
    }

    this._syncSemantics()
    this._addEventListeners()
  }

  // Getters

  static override get Default(): typeof Default {
    return Default
  }

  static override get DefaultType(): typeof DefaultType {
    return DefaultType
  }

  static override get NAME(): string {
    return NAME
  }

  // Public

  override show(relatedTarget?: HTMLElement | null): Promise<void> {
    if (!this._isOverlay()) {
      return this._collapse(false)
    }

    this._syncSemantics(true)
    return super.show(relatedTarget)
  }

  override hide(): Promise<void> {
    return this._element.open || this._isOverlay() ? super.hide() : this._collapse(true)
  }

  override toggle(relatedTarget?: HTMLElement | null): Promise<void> {
    if (this._isOverlay()) {
      return this._toggleOpens(relatedTarget) ? this.show(relatedTarget) : this.hide()
    }

    return this._collapse(!this._element.classList.contains(CLASS_NAME_HIDE))
  }

  narrow(): void {
    if (!this._isMobile()) {
      this._element.classList.add(CLASS_NAME_SIDEBAR_NARROW)
      this._narrow = true
    }
  }

  unfoldable(): void {
    if (!this._isMobile()) {
      this._element.classList.add(CLASS_NAME_SIDEBAR_NARROW_UNFOLDABLE)
      this._unfoldable = true
    }
  }

  reset(): void {
    if (!this._isMobile()) {
      if (this._narrow) {
        this._element.classList.remove(CLASS_NAME_SIDEBAR_NARROW)
        this._narrow = false
      }

      if (this._unfoldable) {
        this._element.classList.remove(CLASS_NAME_SIDEBAR_NARROW_UNFOLDABLE)
        this._unfoldable = false
      }
    }
  }

  toggleNarrow(): void {
    if (this._narrow) {
      this.reset()
      return
    }

    this.narrow()
  }

  toggleUnfoldable(): void {
    if (this._unfoldable) {
      this.reset()
      return
    }

    this.unfoldable()
  }

  override dispose(): void {
    EventHandler.off(window, EVENT_RESIZE, this._resizeHandler)

    super.dispose()
  }

  // Protected

  override _getConfig(config?: ComponentConfig | null): ComponentConfig {
    return { ...super._getConfig(config), backdrop: true, keyboard: true }
  }

  protected override _onAfterHide(): void {
    this._closingInline = false
  }

  protected override _isAnimated(): boolean {
    return !this._closingInline
  }

  protected override _shouldDeferClose(): boolean {
    return this._isAnimated()
  }

  // Private

  _isMobile(): boolean {
    return Boolean(getComputedStyle(this._element).getPropertyValue('--cui-is-mobile'))
  }

  _isOverlay(): boolean {
    return this._isMobile() || this._element.classList.contains(CLASS_NAME_SIDEBAR_OVERLAID)
  }

  async _collapse(collapse: boolean): Promise<void> {
    if (this._element.classList.contains(CLASS_NAME_HIDE) === collapse || EventHandler.trigger(this._element, collapse ? EVENT_HIDE : EVENT_SHOW).defaultPrevented) {
      return
    }

    this._element.classList.toggle(CLASS_NAME_HIDE, collapse)

    await this._queueCallback(() => {
      EventHandler.trigger(this._element, collapse ? EVENT_HIDDEN : EVENT_SHOWN)
    }, this._element, true)
  }

  _closeInline(): void {
    const active = document.activeElement as HTMLElement | null

    if (!this._canHide()) {
      return
    }

    this._closingInline = !this._isOverlay()
    this._hide()

    if (active && this._element.contains(active) && !this._isOverlay() && !this._element.classList.contains(CLASS_NAME_HIDE)) {
      active.focus({ preventScroll: true })
    }
  }

  _syncSemantics(overlay: boolean = this._element.open || this._isOverlay()): void {
    if (!overlay && !this._names) {
      this._names = ATTRIBUTES_NAME.map(name => [name, this._element.getAttribute(name)])
      for (const name of ATTRIBUTES_NAME) {
        this._element.removeAttribute(name)
      }

      this._element.setAttribute('role', 'presentation')
    } else if (overlay && this._names) {
      for (const [name, value] of this._names) {
        if (value !== null) {
          this._element.setAttribute(name, value)
        }
      }

      this._names = null
      this._element.removeAttribute('role')
    }
  }

  _addEventListeners(): void {
    EventHandler.on(this._element, EVENT_CLICK_DATA_API, SELECTOR_DATA_TOGGLE, event => {
      event.preventDefault()
      const toggle = Manipulator.getDataAttribute((event.target as HTMLElement).closest(SELECTOR_DATA_TOGGLE)!, 'toggle')

      if (toggle === 'narrow') {
        this.toggleNarrow()
      }

      if (toggle === 'unfoldable') {
        this.toggleUnfoldable()
      }
    })

    EventHandler.on(this._element, EVENT_CLICK_DATA_API, SELECTOR_DATA_CLOSE, event => {
      event.preventDefault()
      this.hide()
    })

    EventHandler.on(this._element, EVENT_CLICK_DATA_API, SELECTOR_NAV_LINK, event => {
      const { altKey, button, ctrlKey, metaKey, shiftKey } = event as MouseEvent

      if (this._element.open && !(button || altKey || ctrlKey || metaKey || shiftKey)) {
        this.hide()
      }
    })

    EventHandler.on(window, EVENT_RESIZE, this._resizeHandler)
  }

  // Static

  static jQueryInterface(this: any, config: any): void {
    return jQueryDispatch(this, Sidebar, config)
  }
}

/**
 * ------------------------------------------------------------------------
 * Data Api implementation
 * ------------------------------------------------------------------------
 */

EventHandler.on(document, EVENT_CLICK_DATA_API, SELECTOR_DATA_TOGGLE_SIDEBAR, event => {
  const trigger = event.delegateTarget as HTMLElement
  const target = SelectorEngine.getElementFromSelector(trigger)

  if (!target) {
    return
  }

  if (['A', 'AREA'].includes(trigger.tagName)) {
    event.preventDefault()
  }

  if (!isDisabled(trigger)) {
    Sidebar.getOrCreateInstance(target).toggle(trigger)
  }
})

onDocumentReady(window, EVENT_LOAD_DATA_API, () => {
  for (const element of Array.from(document.querySelectorAll(SELECTOR_SIDEBAR))) {
    Sidebar.getOrCreateInstance(element)
  }
})

/**
 * ------------------------------------------------------------------------
 * jQuery
 */

defineJQueryPlugin(Sidebar)

export default Sidebar
