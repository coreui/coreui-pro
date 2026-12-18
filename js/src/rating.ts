/**
 * --------------------------------------------------------------------------
 * CoreUI PRO rating.js
 * License (https://coreui.io/pro/license/)
 * --------------------------------------------------------------------------
 */

import BaseComponent from './base-component.js'
import EventHandler from './dom/event-handler.js'
import SelectorEngine from './dom/selector-engine.js'
import { onDocumentReady } from './util/component-functions.js'
import FieldValidation from './util/field-validation.js'
import { watchFieldset } from './util/fieldset.js'
import { type ValidationState } from './util/form-validation.js'
import { sanitizeByConfig, type SanitizerAllowList, SVGAllowlist } from './util/sanitizer.js'
import {
  defineJQueryPlugin, getUID, jQueryDispatch, writeAttribute
} from './util/index.js'
import Tooltip from './tooltip.js'

/**
 * Constants
 */

const NAME = 'rating'
const DATA_KEY = 'coreui.rating'
const EVENT_KEY = `.${DATA_KEY}`
const DATA_API_KEY = '.data-api'

const EVENT_CHANGE = `change${EVENT_KEY}`
const EVENT_CLICK = `click${EVENT_KEY}`
const EVENT_HOVER = `hover${EVENT_KEY}`
const EVENT_KEYDOWN = `keydown${EVENT_KEY}`
const EVENT_LOAD_DATA_API = `load${EVENT_KEY}${DATA_API_KEY}`
const EVENT_MOUSEENTER = `mouseenter${EVENT_KEY}`
const EVENT_MOUSELEAVE = `mouseleave${EVENT_KEY}`

const CLASS_NAME_ACTIVE = 'active'
const CLASS_NAME_DISABLED = 'disabled'
const CLASS_NAME_RATING = 'rating'
const CLASS_NAME_RATING_ITEM = 'rating-item'
const CLASS_NAME_RATING_ITEM_ICON = 'rating-item-icon'
const CLASS_NAME_RATING_ITEM_CUSTOM_ICON = 'rating-item-custom-icon'
const CLASS_NAME_RATING_ITEM_CUSTOM_ICON_ACTIVE = 'rating-item-custom-icon-active'
const CLASS_NAME_RATING_ITEM_INPUT = 'rating-item-input'
const CLASS_NAME_RATING_ITEM_LABEL = 'rating-item-label'
const CLASS_NAME_READONLY = 'readonly'

const SIZE_CLASS_NAMES = ['rating-lg', 'rating-sm']

const SELECTOR_DATA_RATING = '[data-coreui-rating]'
const SELECTOR_RATING_ITEM = '.rating-item'
const SELECTOR_RATING_ITEM_INPUT = '.rating-item-input'
const SELECTOR_RATING_ITEM_LABEL = '.rating-item-label'

type RatingConfig = {
  activeIcon: string | Record<number, string> | null
  allowClear: boolean
  allowList: SanitizerAllowList
  ariaItemLabel: (value: number, itemCount: number) => string
  disabled: boolean
  highlightOnlySelected: boolean
  icon: string | Record<number, string> | null
  itemCount: number
  name: string | null
  precision: number
  readonly: boolean
  required: boolean
  sanitize: boolean
  sanitizeFn: ((unsafeHtml: string) => string) | null
  size: 'sm' | 'lg' | null
  tooltips: boolean | string | string[] | Record<string, string>
  validationState: ValidationState | null
  value: number | null
}

const Default: RatingConfig = {
  activeIcon: null,
  allowClear: false,
  allowList: SVGAllowlist,
  ariaItemLabel: (value: number, itemCount: number) => `${value} of ${itemCount}`,
  disabled: false,
  highlightOnlySelected: false,
  icon: null,
  itemCount: 5,
  name: null,
  precision: 1,
  readonly: false,
  required: false,
  sanitize: true,
  sanitizeFn: null,
  size: null,
  tooltips: false,
  validationState: null,
  value: null
}

const DefaultType = {
  activeIcon: '(object|string|null)',
  allowClear: 'boolean',
  allowList: 'object',
  ariaItemLabel: 'function',
  disabled: 'boolean',
  highlightOnlySelected: 'boolean',
  icon: '(object|string|null)',
  itemCount: 'number',
  name: '(string|null)',
  precision: 'number',
  readonly: 'boolean',
  required: 'boolean',
  sanitize: 'boolean',
  sanitizeFn: '(null|function)',
  size: '(string|null)',
  tooltips: '(array|boolean|object)',
  validationState: '(string|null|undefined)',
  value: '(number|null)'
}

/**
 * Class definition
 */

class Rating extends BaseComponent {
  protected declare _currentValue: number | null
  protected declare _disabled: boolean
  protected declare _fieldsetWatch: HTMLElement
  protected declare _hoverReported: boolean
  protected declare _hoverValue: number | null
  protected declare _items: HTMLElement[]
  protected declare _name: string
  protected declare _startValue: number | null
  protected declare _tooltip: Tooltip | null
  protected declare _validation: FieldValidation

  constructor(element?: string | Element | null, config?: Partial<RatingConfig> | null) {
    super(element)

    this._items = []
    this._config = this._getConfig(config)
    this._currentValue = this._config.value
    this._disabled = this._config.disabled
    this._hoverReported = false
    this._hoverValue = null
    this._startValue = this._config.value
    this._name = this._config.name || getUID(`${this.constructor.NAME}-name-`).toString()
    this._items = Array.from({ length: this._config.itemCount }, (_, index) => this._createRatingItem(index))
    this._currentValue = this._starValue(this._currentValue)
    this._validation = new FieldValidation(this._element, {
      config: () => this._config,
      describedTargets: () => this._radios(),
      fields: () => this._radios(),
      frames: () => [this._element],
      invalidTargets: () => [this._element],
      pageDescribed: () => [this._element],
      restore: () => this._restoreValue()
    })

    this._tooltip = null

    this._createRating()
    this._fieldsetWatch = watchFieldset(this._element.lastElementChild!, () => this._applyDisabledState())
    this._element.classList.toggle(CLASS_NAME_DISABLED, this._isDisabled())
    this._addEventListeners()
    this._createTooltip()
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
  disable(): void {
    this._setDisabled(true)
  }

  enable(): void {
    this._setDisabled(false)
  }

  setValidationState(validationState: ValidationState | null): void {
    this._config = this._getConfig({ ...this._config, validationState })
    this._validation.update()
  }

  setValue(value: RatingConfig['value']): void {
    this._typeCheckConfig({ value }, { value: DefaultType.value })
    this._writeValue(this._starValue(value))
  }

  reset(value: number | null = null): void {
    this._typeCheckConfig({ value }, { value: DefaultType.value })
    this._commitValue(this._starValue(value))
  }

  override dispose(): void {
    if (!this._element) {
      return
    }

    this._fieldsetWatch?.remove()
    this._validation?.dispose()
    this._removeRating()
    this._tooltip?.dispose()
    super.dispose()
  }

  // Private
  _setDisabled(disabled: boolean): void {
    if (disabled === this._disabled) {
      return
    }

    this._disabled = disabled

    for (const radio of this._radios()) {
      radio.disabled = disabled
    }

    this._applyDisabledState()
  }

  _applyDisabledState(): void {
    const disabled = this._isDisabled()

    this._element.classList.toggle(CLASS_NAME_DISABLED, disabled)

    if (disabled) {
      this._tooltip?.disable()
    } else if (!this._config.readonly) {
      this._tooltip?.enable()
    }

    this._paintLabels()
    this._validation.update()
  }

  _isDisabled(): boolean {
    return this._disabled || this._fieldsetWatch.matches(':disabled')
  }

  _writeValue(value: number | null): void {
    this._currentValue = value
    this._hoverValue = null

    for (const radio of this._radios()) {
      radio.checked = Number(radio.value) === value
    }

    this._paintLabels()
    this._updateTabStop()
    this._validation.update()
  }

  _commitValue(value: number | null): void {
    const isChanged = value !== this._currentValue

    this._writeValue(value)

    if (isChanged) {
      EventHandler.trigger(this._element, EVENT_CHANGE, {
        value
      })
    }
  }

  _paintLabels(): void {
    const isPreview = this._hoverValue !== null && !this._isDisabled() && !this._config.readonly
    const value = isPreview ? this._hoverValue : this._currentValue

    for (const input of this._radios()) {
      const label = SelectorEngine.findOne(SELECTOR_RATING_ITEM_LABEL, input.parentElement as ParentNode)!
      const inputValue = Number(input.value)
      const isActive = value !== null && (this._config.highlightOnlySelected ? inputValue === value : inputValue <= value)

      label.classList.toggle(CLASS_NAME_ACTIVE, isActive)
    }
  }

  _radios(): HTMLInputElement[] {
    return SelectorEngine.find<HTMLInputElement>(SELECTOR_RATING_ITEM_INPUT, this._element as ParentNode)
  }

  _tabStopRadio(): HTMLInputElement | undefined {
    const radios = this._radios()

    return radios.find(radio => radio.checked) ?? radios[0]
  }

  _removeRating(): void {
    this._tooltip?.hide()

    for (const item of this._items) {
      item.remove()
    }

    this._items = []
  }

  _addEventListeners(): void {
    EventHandler.on(this._element, EVENT_CLICK, SELECTOR_RATING_ITEM_INPUT, (event: any) => {
      if (this._config.readonly) {
        event.preventDefault()
        return
      }

      if (!this._isDisabled() && this._config.allowClear && Number(event.target.value) === this._currentValue) {
        this._commitValue(null)
      }
    })

    EventHandler.on(this._element, EVENT_CHANGE, SELECTOR_RATING_ITEM_INPUT, ({ target }: any) => {
      if (this._isDisabled() || this._config.readonly) {
        return
      }

      this._commitValue(Number(target.value))
    })

    EventHandler.on(this._element, EVENT_MOUSEENTER, SELECTOR_RATING_ITEM_LABEL, ({ target }) => {
      if (this._isDisabled() || this._config.readonly) {
        return
      }

      const label = (target as HTMLElement).closest(SELECTOR_RATING_ITEM_LABEL)!
      const input = SelectorEngine.findOne<HTMLInputElement>(SELECTOR_RATING_ITEM_INPUT, label.parentElement as ParentNode)!

      this._hoverReported = true
      this._hoverValue = Number(input.value)
      this._paintLabels()

      EventHandler.trigger(this._element, EVENT_HOVER, {
        value: this._hoverValue
      })
    })

    EventHandler.on(this._element, EVENT_MOUSELEAVE, SELECTOR_RATING_ITEM_LABEL, () => {
      this._hoverValue = null
      this._paintLabels()

      if (!this._hoverReported) {
        return
      }

      this._hoverReported = false

      EventHandler.trigger(this._element, EVENT_HOVER, {
        value: null
      })
    })

    EventHandler.on(this._element, EVENT_KEYDOWN, SELECTOR_RATING_ITEM_INPUT, (event: any) => {
      if (this._config.readonly && event.key?.startsWith('Arrow')) {
        event.preventDefault()
      }
    })
  }

  _createTooltip(): void {
    const { tooltips } = this._config

    if (tooltips === false) {
      return
    }

    this._tooltip = new Tooltip(this._element, {
      anchors: `${SELECTOR_RATING_ITEM}, ${SELECTOR_RATING_ITEM} > div`,
      disabled: this._isDisabled() || this._config.readonly,
      title(anchor: Element) {
        const { value } = SelectorEngine.findOne<HTMLInputElement>(SELECTOR_RATING_ITEM_INPUT, anchor)!

        if (Array.isArray(tooltips)) {
          return tooltips[Math.ceil(Number(value)) - 1]
        }

        return typeof tooltips === 'object' ? tooltips[value] : value
      }
    })
  }

  override _configAfterMerge(config: any): any {
    if (typeof config.tooltips === 'string') {
      config.tooltips = config.tooltips.split(',')
    }

    return config
  }

  _createRating(): void {
    this._element.classList.add(CLASS_NAME_RATING)
    this._element.classList.toggle(CLASS_NAME_DISABLED, this._disabled)
    this._element.classList.toggle(CLASS_NAME_READONLY, Boolean(this._config.readonly))

    this._element.classList.remove(...SIZE_CLASS_NAMES)

    if (this._config.size) {
      this._element.classList.add(`rating-${this._config.size}`)
    }

    this._element.setAttribute('role', 'radiogroup')
    writeAttribute(this._element, 'aria-readonly', this._config.readonly ? 'true' : null)
    writeAttribute(this._element, 'aria-required', this._isRequired() ? 'true' : null)

    this._element.append(...this._items)
    this._paintLabels()
    this._updateTabStop()
    this._validation.refresh()
  }

  _starValue(value: number | null): number | null {
    if (value !== null && value !== 0 && !this._items.some(item => item.querySelector(`${SELECTOR_RATING_ITEM_INPUT}[value="${value}"]`))) {
      throw new TypeError(`${NAME.toUpperCase()}: Option "value" provided value "${value}" but expected the value of a star.`)
    }

    return value ? Number(value) : null
  }

  _isRequired(): boolean {
    return this._config.required && !this._config.readonly
  }

  _updateTabStop(): void {
    if (!this._config.readonly) {
      return
    }

    const stop = this._tabStopRadio()

    for (const input of this._radios()) {
      input.tabIndex = input === stop ? 0 : -1
    }
  }

  _restoreValue(): void {
    const checkedInput = SelectorEngine.findOne<HTMLInputElement>(`${SELECTOR_RATING_ITEM_INPUT}:checked`, this._element as ParentNode)

    this._commitValue(checkedInput ? Number(checkedInput.value) : null)
  }

  _createRatingItem(index: number): HTMLElement {
    const ratingItemElement = document.createElement('div')
    ratingItemElement.classList.add(CLASS_NAME_RATING_ITEM)

    const numberOfRadios = 1 / this._config.precision

    // eslint-disable-next-line array-callback-return
    Array.from({ length: numberOfRadios }, (_, _index) => {
      const ratingItemId = getUID(`${this.constructor.NAME}${index}`).toString()
      const isNotLastItem = _index + 1 < numberOfRadios
      const value = Number((index + ((_index + 1) * this._config.precision)).toFixed(10))

      // Create label
      const ratingItemLabelElement = document.createElement('label')
      ratingItemLabelElement.classList.add(CLASS_NAME_RATING_ITEM_LABEL)
      ratingItemLabelElement.setAttribute('for', ratingItemId)

      if (isNotLastItem) {
        ratingItemLabelElement.style.zIndex = ((1 / this._config.precision) - _index) as any
        ratingItemLabelElement.style.position = 'absolute'
        ratingItemLabelElement.style.width = `${this._config.precision * (_index + 1) * 100}%`
        ratingItemLabelElement.style.overflow = 'hidden'
        ratingItemLabelElement.style.opacity = 0 as any
      }

      if (this._config.icon) {
        const ratingItemIconElement = document.createElement('div')
        ratingItemIconElement.classList.add(CLASS_NAME_RATING_ITEM_CUSTOM_ICON)
        ratingItemIconElement.innerHTML = sanitizeByConfig(typeof this._config.icon === 'object' ? this._config.icon[index + 1] : this._config.icon, this._config)

        ratingItemLabelElement.append(ratingItemIconElement)
      } else {
        const ratingItemIconElement = document.createElement('div')
        ratingItemIconElement.classList.add(CLASS_NAME_RATING_ITEM_ICON)

        ratingItemLabelElement.append(ratingItemIconElement)
      }

      if (this._config.icon && this._config.activeIcon) {
        const ratingItemIconActiveElement = document.createElement('div')
        ratingItemIconActiveElement.classList.add(CLASS_NAME_RATING_ITEM_CUSTOM_ICON_ACTIVE)
        ratingItemIconActiveElement.innerHTML = sanitizeByConfig(typeof this._config.activeIcon === 'object' ? this._config.activeIcon[index + 1] : this._config.activeIcon, this._config)

        ratingItemLabelElement.append(ratingItemIconActiveElement)
      }

      // Create input
      const ratingItemInputElement = document.createElement('input')
      ratingItemInputElement.classList.add(CLASS_NAME_RATING_ITEM_INPUT)
      ratingItemInputElement.id = ratingItemId
      ratingItemInputElement.type = 'radio'
      ratingItemInputElement.value = value as any

      if (!this._config.readonly) {
        ratingItemInputElement.name = this._name
      } else if (this._config.name) {
        ratingItemInputElement.name = this._config.name
      }

      if (typeof this._config.ariaItemLabel === 'function') {
        ratingItemInputElement.setAttribute('aria-label', this._config.ariaItemLabel(value, this._config.itemCount))
      }

      if (this._disabled) {
        ratingItemInputElement.disabled = true
      }

      ratingItemInputElement.required = this._isRequired()

      ratingItemInputElement.defaultChecked = this._startValue === value
      ratingItemInputElement.checked = this._currentValue === value

      // Append elements

      if (this._config.precision === 1) {
        ratingItemElement.append(ratingItemLabelElement)
        ratingItemElement.append(ratingItemInputElement)
      } else {
        const wrapper = document.createElement('div')
        wrapper.append(ratingItemLabelElement)
        wrapper.append(ratingItemInputElement)
        ratingItemElement.append(wrapper)
      }
    })

    return ratingItemElement
  }

  // Static
  static jQueryInterface(this: any, config: any, ...args: any[]): void {
    return jQueryDispatch(this, Rating, config, args)
  }
}

/**
 * Data API implementation
 */

onDocumentReady(window, EVENT_LOAD_DATA_API, () => {
  const ratings = SelectorEngine.find(SELECTOR_DATA_RATING)
  for (const rating of ratings) {
    Rating.getOrCreateInstance(rating)
  }
})

/**
 * jQuery
 */

defineJQueryPlugin(Rating)

export default Rating
export type { RatingConfig }
