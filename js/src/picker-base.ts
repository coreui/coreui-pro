/**
 * --------------------------------------------------------------------------
 * CoreUI PRO picker-base.js
 * License (https://coreui.io/pro/license/)
 * --------------------------------------------------------------------------
 */

import BaseComponent from './base-component.js'
import EventHandler from './dom/event-handler.js'
import SelectorEngine from './dom/selector-engine.js'
import { constrainPage, convertToDateObject } from './util/calendar.js'
import { getForwardedOptions } from './util/composite.js'
import type { ComponentConfig } from './util/config.js'
import { getHourCycle, getReferenceToday, getTimeEntry } from './util/date-sections.js'
import FieldValidation from './util/field-validation.js'
import { watchFieldset } from './util/fieldset.js'
import { holdsFocusOrNone, keepFocusInField } from './util/focus.js'
import {
  appendControlGroupField,
  applyControlGroupClasses,
  applyControlGroupSize,
  createControlGroupAction
} from './util/form-control-group.js'
import { type ValidationState } from './util/form-validation.js'
import { getUID, joinIds, writeAttribute } from './util/index.js'
import { settleClick } from './util/layers.js'
import Popup from './util/popup.js'
import { sanitizeByConfig } from './util/sanitizer.js'

/**
 * Constants
 */

const CLASS_NAME_CLEANER = 'form-control-cleaner'
const CLASS_NAME_DISABLED = 'disabled'
const CLASS_NAME_INDICATOR = 'form-control-action'
const CLASS_NAME_INPUT_GROUP = 'form-control-group'
const CLASS_NAME_PICKER = 'picker'
const CLASS_NAME_POPUP = 'popup'
const CLASS_NAME_SHOW = 'show'

const SELECTOR_ACTION = '[data-coreui-picker-action]'
const SELECTOR_SECTION = '[data-coreui-section]'
const SELECTOR_SVG = 'svg'
const SELECTOR_TEMPLATE_FOOTER = 'template[data-coreui-template="footer"]'

type WriteSource = 'calendar' | 'code' | 'selection'

/**
 * Class definition
 */

abstract class PickerBase extends BaseComponent {
  protected declare _adoptedAttributes: [Element, string, string | null, string | null][]
  protected declare _cleanerElement: HTMLElement | null
  protected declare _createdElements: Element[]
  protected declare _fieldsetWatch: HTMLElement | null
  protected declare _footerTemplate: HTMLTemplateElement | null
  protected declare _gesture: boolean
  protected declare _input: any
  protected declare _menu: HTMLElement
  protected declare _popup: Popup
  protected declare _source: WriteSource | null
  protected declare _staleParts: 'code' | 'paint' | null
  protected declare _toggleElement: HTMLElement | null
  protected declare _validation: FieldValidation

  constructor(element?: string | Element | null, config?: ComponentConfig | null) {
    super(element, config)

    this._adoptedAttributes = []
    this._cleanerElement = null
    this._createdElements = []
    this._fieldsetWatch = null
    this._footerTemplate = SelectorEngine.findOne(SELECTOR_TEMPLATE_FOOTER, this._element) as HTMLTemplateElement | null
    this._gesture = false
    this._input = null
    this._menu = null as any
    this._popup = null as any
    this._source = null
    this._staleParts = null
    this._toggleElement = null
    this._validation = new FieldValidation(this._element, {
      aliases: true,
      config: () => this._config,
      fields: () => [],
      frames: () => this._stateFrames(),
      invalidTargets: () => [],
      restore: () => this.reset()
    })
  }

  // Getters
  // Public
  show(): void {
    this._popup.show()
  }

  hide(): void {
    this._popup.hide()
  }

  toggle(): void {
    return this._popup.isShown ? this.hide() : this.show()
  }

  clear(): void {
    const isFilled = this._input._isFilled()
    this._emptyValue()

    if (isFilled) {
      EventHandler.trigger(this._element, this.constructor.eventName('clear'))
    }
  }

  reset(): void {
    this._write(this._input._initialDate)
  }

  setValidationState(validationState: ValidationState | null): void {
    this._config = this._getConfig({ ...this._config, invalid: false, valid: false, validationState })
    this._validation.update()
  }

  override dispose(): void {
    if (!this._element) {
      return
    }

    this._fieldsetWatch?.remove()
    for (const element of this._listeningElements()) {
      EventHandler.off(element, this.constructor.EVENT_KEY)
    }

    this._popup.dispose()
    this._input.dispose()
    this._disposeParts()

    for (const element of this._createdElements) {
      element.remove()
    }

    this._restoreAdoptedAttributes()
    this._validation.dispose()

    super.dispose()
  }

  // Private
  override _configAfterMerge(config: ComponentConfig): ComponentConfig {
    for (const key of ['date', 'endDate', 'maxDate', 'minDate', 'startDate']) {
      if (key in config) {
        config[key] = this._toDate(config[key], config)
      }
    }

    return config
  }

  _createPopup(): void {
    this._popup = new Popup({
      anchor: this._popupAnchor(),
      container: this._config.container,
      content: this._menu,
      onBeforeHide: () => !EventHandler.trigger(this._element, this.constructor.eventName('hide'))?.defaultPrevented && Boolean(this._element),
      onBeforeShow: () => {
        if (!this._isEditable() || EventHandler.trigger(this._element, this.constructor.eventName('show'))?.defaultPrevented || !this._element) {
          return false
        }

        this._input._endEntry()
        return Boolean(this._element)
      },
      onHidden: () => EventHandler.trigger(this._element, this.constructor.eventName('hidden')),
      onHide: () => {
        this._onPopupHide()
        this._clearToggleAttribute('aria-controls')
        this._menu.classList.remove(CLASS_NAME_SHOW)
        this._element.classList.remove(CLASS_NAME_SHOW)
        this._writeToggleAttribute('aria-expanded', 'false')
      },
      onShow: () => {
        this._writeToggleAttribute('aria-controls', this._menu.id)
        this._menu.classList.add(CLASS_NAME_SHOW)
        this._element.classList.add(CLASS_NAME_SHOW)
        this._onPopupShow()
        this._writeToggleAttribute('aria-expanded', 'true')
      },
      onShown: () => EventHandler.trigger(this._element, this.constructor.eventName('shown'))
    })
  }

  _addEventListeners(): void {
    const eventName = this.constructor.eventName('click')
    this._fieldsetWatch = watchFieldset(this._element.lastElementChild!, () => {}, () => this.hide())

    if (this._cleanerElement) {
      EventHandler.on(this._cleanerElement, eventName, (event: any) => {
        settleClick(event)
        event.stopPropagation()

        if (!this._isEditable()) {
          return
        }

        this.clear()

        if (this._element && holdsFocusOrNone(this._cleanerElement)) {
          SelectorEngine.findOne(SELECTOR_SECTION, this._popupAnchor())?.focus()
        }
      })
    }

    EventHandler.on(this._toggleElement, eventName, () => {
      this._toggleElement!.focus({ preventScroll: true })

      if (this._element) {
        this.toggle()
      }
    })

    EventHandler.on(this._menu, this.constructor.eventName('pointerdown'), () => this._holdParts())

    EventHandler.on(this._menu, this.constructor.eventName('mousedown'), (event: any) => keepFocusInField(this._menu, event))

    EventHandler.on(this._menu, eventName, SELECTOR_ACTION, (event: any) => {
      const action = event.target.closest(SELECTOR_ACTION).dataset.coreuiPickerAction
      const context = this.getContext()

      if (typeof context[action] === 'function') {
        context[action]()
      }
    })

    EventHandler.on(this._menu, eventName, () => this._releaseParts())
  }

  _stateFrames(): Element[] {
    return []
  }

  _isEditable(): boolean {
    return !this._config.disabled && !this._fieldsetWatch?.matches(':disabled') && !this._config.readonly
  }

  _createControlGroup(className: string): void {
    this._element.classList.add(className, CLASS_NAME_PICKER)
    applyControlGroupClasses(this._element, CLASS_NAME_INPUT_GROUP)
    applyControlGroupSize(this._element, this._config.size)
  }

  _appendField(): HTMLElement {
    const field = document.createElement('div')
    this._createdElements.push(appendControlGroupField(this._element, field, this._config.floatingLabel, `${this.constructor.NAME}-`))

    return field
  }

  _createInput(Input: any, element: HTMLElement, date: Date | null, overrides: Record<string, any> = {}): void {
    this._input = new Input(element, this._forwardConfig(Input, {
      date,
      disabled: this._config.disabled,
      locale: this._config.locale,
      name: this._config.name,
      seconds: Boolean(this._config.seconds),
      ...overrides
    }, {
      ...(this._config.floatingLabel ? { ariaLabel: this._config.floatingLabel } : {}),
      ...this._config.inputOptions,
      readonly: this._config.readonly,
      validationState: null
    }))
    this._validation.adopt(this._input._validation)

    EventHandler.on(element, Input.eventName(Input.CHANGE_EVENT_NAME), (event: any) => {
      this._onFieldChange(event.date, event.error)
    })
  }

  _appendCleaner(group: HTMLElement, label: string): void {
    if (this._config.cleaner) {
      this._cleanerElement = this._appendAction(group, CLASS_NAME_CLEANER, this._config.cleanerIcon, label)
    }
  }

  _appendToggle(group: HTMLElement, label: string, icon: string): void {
    if (this._config.pickerIcon) {
      this._toggleElement = this._appendAction(group, CLASS_NAME_INDICATOR, this._config.pickerIcon === true ? icon : this._config.pickerIcon, label)
    }
  }

  _appendAction(group: HTMLElement, className: string, icon: string, label: string): HTMLElement {
    const action = createControlGroupAction({
      className, disabled: !this._isEditable(), icon, label, sanitizeIcon: (value: string) => sanitizeByConfig(value, this._config)
    })
    group.append(action)
    this._createdElements.push(action)

    return action
  }

  _createDiv(className: string, ...children: Node[]): HTMLElement {
    const element = document.createElement('div')
    element.classList.add(className)
    element.append(...children)

    return element
  }

  _createMenu(prefix: string, parts: Node[], nowAction?: string): HTMLElement {
    const body = this._createDiv(`${prefix}-body`, ...parts)

    this._menu = this._createDiv(CLASS_NAME_POPUP, body)
    this._menu.id = getUID(`${this.constructor.NAME}-popup-`)
    this._menu.classList.add(`${prefix}-popup`)
    this._menu.setAttribute('aria-label', this._popupLabel())
    this._writeToggleAttribute('aria-expanded', 'false')
    this._writeToggleAttribute('aria-haspopup', 'dialog')

    if (!this._footerTemplate) {
      return body
    }

    const footer = this._createDiv(`${prefix}-footer`, this._footerTemplate.content.cloneNode(true))

    if (nowAction && !this._input.isDateSelectable(new Date())) {
      for (const button of SelectorEngine.find(nowAction, footer)) {
        if ('disabled' in button) {
          (button as HTMLButtonElement).disabled = true
        }
      }
    }

    this._menu.append(footer)

    return body
  }

  _createSelection(Selection: any, element: HTMLElement, overrides: Record<string, any>, onChange: (time: Date) => void): any {
    const hourCycle = getHourCycle(this._input._sections)

    const selection = new Selection(element, this._forwardConfig(Selection, {
      locale: this._config.locale,
      ...overrides
    }, {
      ...this._config.selectionOptions,
      ...(hourCycle && { hourCycle }),
      onChange,
      time: this._input.getDate()
    }))
    const followEntry = () => {
      if (!this._input.getDate() && !this._input._draft) {
        selection._setEntry(getTimeEntry(this._input._sections), this._deferParts())
      }
    }

    this._input._onValue = followEntry
    followEntry()

    return selection
  }

  _write(value: Date | null, source: WriteSource = 'code', triggerChange = true): void {
    const previous = this._source
    this._source = source

    try {
      this._input.setDate(this._toDate(value), triggerChange)

      if (this._element && this._source === source) {
        this._syncParts()
      }
    } finally {
      this._source = previous
    }
  }

  _emptyValue(): void {
    this._write(null)
  }

  _syncParts(_inPlace = false): void {}

  _deferParts(): boolean {
    if (this._gesture && this._staleParts !== 'code') {
      this._staleParts = this._source === 'code' ? 'code' : 'paint'
    }

    return this._gesture
  }

  _holdParts(): void {
    if (this._gesture) {
      return
    }

    const types = ['change', 'click', 'keydown', 'pointercancel']
    const release = (event: Event) => {
      if (event.type === 'change' && !this._menu.contains(event.target as Node)) {
        return
      }

      for (const type of types) {
        window.removeEventListener(type, release, true)
      }

      if (event.type === 'change' || event.type === 'keydown') {
        this._releaseParts()
      } else {
        setTimeout(() => this._releaseParts())
      }
    }

    this._gesture = true

    for (const type of types) {
      window.addEventListener(type, release, true)
    }
  }

  _releaseParts(): void {
    if (!this._gesture || !this._element) {
      return
    }

    this._gesture = false

    const stale = this._staleParts
    this._staleParts = null

    if (stale) {
      this._source = stale === 'code' ? 'code' : null
      this._syncParts(stale === 'paint')
    }
  }

  _originalDefault(): Record<string, any> {
    return this.constructor.Default
  }

  _forwardConfig(Component: any, overrides: Record<string, any> = {}, extra: Record<string, any> = {}): Record<string, any> {
    const forwarded = getForwardedOptions(Object.keys(Component.Default), this._config, this._originalDefault())

    return { ...forwarded, ...overrides, ...extra }
  }

  _toDate(value: any, { locale, selectionType }: ComponentConfig = this._config): any {
    return selectionType && selectionType !== 'day' ? convertToDateObject(value, selectionType, locale) ?? convertToDateObject(value, 'day', locale) ?? value : value
  }

  _pageWithinLimits(date: Date = getReferenceToday(this._config.referenceYear)): Date {
    const { locale, maxDate, minDate, selectionType } = { ...this._config, ...this._config.calendarOptions }

    return constrainPage(date, minDate, maxDate, selectionType, locale)
  }

  _baseContext(): Record<string, any> {
    return {
      clear: () => this.clear(),
      close: () => this.hide(),
      disabled: this._config.disabled || Boolean(this._fieldsetWatch?.matches(':disabled')),
      reset: () => this.reset()
    }
  }

  _writeAdoptedAttribute(element: Element, name: string, value: string | null): void {
    const recorded = this._adoptedAttributes.find(([recordedElement, recordedName]) => recordedElement === element && recordedName === name)

    if (recorded) {
      recorded[3] = value
    } else {
      this._adoptedAttributes.push([element, name, element.getAttribute(name), value])
    }

    writeAttribute(element, name, value)
  }

  _adoptAction(element: HTMLElement, label: string): HTMLElement {
    if (!element.hasAttribute('aria-label') && !element.hasAttribute('aria-labelledby') && !this._showsText(element)) {
      this._writeAdoptedAttribute(element, 'aria-label', label)
    }

    for (const svg of SelectorEngine.find(SELECTOR_SVG, element)) {
      svg.setAttribute('aria-hidden', 'true')
    }

    const editable = this._isEditable()

    if ('disabled' in element) {
      (element as HTMLButtonElement).disabled = !editable
    } else {
      element.classList.toggle(CLASS_NAME_DISABLED, !editable)

      writeAttribute(element, 'aria-disabled', !editable && element.hasAttribute('role') ? 'true' : null)
    }

    return element
  }

  _showsText(element: Element): boolean {
    return [...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE ?
      Boolean(node.textContent?.trim()) :
      node instanceof HTMLElement && !node.hidden && node.getAttribute('aria-hidden') !== 'true' && this._showsText(node))
  }

  _moveAriaToField(element: Element): void {
    const isNamed = element.hasAttribute('aria-label') || element.hasAttribute('aria-labelledby')

    for (const name of ['aria-describedby', 'aria-label', 'aria-labelledby']) {
      const value = this._element.getAttribute(name)
      const own = element.getAttribute(name)

      if (value === null || (name !== 'aria-describedby' && isNamed)) {
        continue
      }

      this._writeAdoptedAttribute(element, name, name === 'aria-describedby' ? joinIds(own, value) : value)
      this._writeAdoptedAttribute(this._element, name, null)
    }
  }

  _restoreAdoptedAttributes(): void {
    for (const [element, name, previous, written] of this._adoptedAttributes) {
      if (element.getAttribute(name) !== written) {
        continue
      }

      writeAttribute(element, name, previous)
    }
  }

  _listeningElements(): (Element | null)[] {
    return [this._menu, this._toggleElement, this._cleanerElement]
  }

  _popupAnchor(): HTMLElement {
    return this._element
  }

  _popupLabel(): string {
    return this._config.ariaPopupLabel
  }

  _writeToggleAttribute(name: string, value: string): void {
    if (!this._toggleElement) {
      return
    }

    if (this._createdElements.includes(this._toggleElement) || (name !== 'aria-label' && name !== 'aria-controls')) {
      this._toggleElement.setAttribute(name, value)
      return
    }

    this._writeAdoptedAttribute(this._toggleElement, name, value)
  }

  _clearToggleAttribute(name: string): void {
    if (!this._toggleElement) {
      return
    }

    const recorded = this._adoptedAttributes.find(([element, recordedName]) => element === this._toggleElement && recordedName === name)

    writeAttribute(this._toggleElement, name, recorded?.[2] ?? null)
  }

  abstract _onPopupShow(): void

  _onPopupHide(): void {}

  _onFieldChange(_date: Date | null, _error: string | null): void {}

  abstract _disposeParts(): void

  abstract getContext(): Record<string, any>
}

export default PickerBase
