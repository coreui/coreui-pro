/**
 * --------------------------------------------------------------------------
 * CoreUI PRO range-slider.js
 * License (https://coreui.io/pro/license/)
 * --------------------------------------------------------------------------
 */

import BaseComponent from './base-component.js'
import EventHandler from './dom/event-handler.js'
import SelectorEngine from './dom/selector-engine.js'
import { onDocumentReady } from './util/component-functions.js'
import FieldValidation from './util/field-validation.js'
import { watchFieldset } from './util/fieldset.js'
import { containsFocus } from './util/focus.js'
import { type ValidationState } from './util/form-validation.js'
import {
  defineJQueryPlugin, getUID, isRTL, joinIds, jQueryDispatch
} from './util/index.js'
import {
  createTicks,
  createTooltip,
  getGrabOffset,
  getKeyValue,
  getNearestIndex,
  getPile,
  getRatioAt,
  getStackOrder,
  getStepSize,
  getThumbBounds,
  getThumbSize,
  getTickLabel,
  getTickPoints,
  getTrackRect,
  getValueText,
  isOrdered,
  normalizeValues,
  sanitizeValue,
  setInputValue,
  type RangeGrid,
  type RangePile,
  type RangeTick,
  type RangeTickPoint
} from './util/range.js'
import { DefaultAllowlist, sanitizeByConfig, type SanitizerAllowList } from './util/sanitizer.js'

/**
 * Constants
 */

const NAME = 'range-slider'
const DATA_KEY = 'coreui.range-slider'
const EVENT_KEY = `.${DATA_KEY}`
const DATA_API_KEY = '.data-api'

const EVENT_CHANGE = `change${EVENT_KEY}`
const EVENT_INPUT = `input${EVENT_KEY}`
const EVENT_KEYDOWN = `keydown${EVENT_KEY}`
const EVENT_POINTERDOWN = `pointerdown${EVENT_KEY}`
const EVENT_LOAD_DATA_API = `load${EVENT_KEY}${DATA_API_KEY}`
const EVENTS_PRESS = [`pointercancel${EVENT_KEY}`, `pointermove${EVENT_KEY}`, `pointerup${EVENT_KEY}`]

const ATTRIBUTE_INVALID_FEEDBACK = 'data-coreui-invalid-feedback'
const HOST_ATTRIBUTES = ['aria-label', 'aria-labelledby', ATTRIBUTE_INVALID_FEEDBACK]

const CLASS_NAME_FORM_RANGE = 'form-range'
const CLASS_NAME_FORM_RANGE_INPUT = 'form-range-input'
const CLASS_NAME_FORM_RANGE_THUMB = 'form-range-thumb'
const CLASS_NAME_FORM_RANGE_VERTICAL = 'form-range-vertical'
const CLASS_NAME_TICKS_CLICKABLE = 'form-range-ticks-clickable'
const CLASS_NAME_TOOLTIP_START = 'bs-tooltip-start'
const CLASS_NAME_TOOLTIP_TOP = 'bs-tooltip-top'

const PROPERTY_FILL = '--cui-range-fill'
const PROPERTY_FILL_START = '--cui-range-fill-start'
const PROPERTY_THUMB_POSITION = '--cui-range-thumb-position'

const SELECTOR_DATA_RANGE_SLIDER = '[data-coreui-range-slider]'
const SELECTOR_INPUT = '.form-range-input'
const SELECTOR_THUMB = '.form-range-thumb'
const SELECTOR_TICK = '.form-range-tick'

type RangeSliderConfig = {
  allowList: SanitizerAllowList
  ariaThumbLabel: string[] | string | ((index: number, total: number) => string) | null
  clickableTicks: boolean
  disabled: boolean
  distance: number
  list: string | null
  max: number
  min: number
  name: string[] | string | null
  sanitize: boolean
  sanitizeFn: ((unsafeHtml: string) => string) | null
  step: number | string
  ticks: RangeTick[] | boolean | string
  tooltipClass: string
  tooltips: boolean | 'always'
  tooltipsFormat: ((value: number) => string) | null
  track: boolean | string
  validationState: ValidationState | null
  value: number[] | number | string
  vertical: boolean
}

type RangeSliderPress = {
  grab: { x: number, y: number }
  index: number
  pile: RangePile
  pointerId: number
  rect: DOMRect
  start: number[]
  thumb: number
}

const Default: RangeSliderConfig = {
  allowList: DefaultAllowlist,
  ariaThumbLabel: null,
  clickableTicks: true,
  disabled: false,
  distance: 0,
  list: null,
  max: 100,
  min: 0,
  name: null,
  sanitize: true,
  sanitizeFn: null,
  step: 1,
  ticks: false,
  tooltipClass: '',
  tooltips: true,
  tooltipsFormat: null,
  track: 'fill',
  validationState: null,
  value: 0,
  vertical: false
}

const DefaultType: Record<string, string> = {
  allowList: 'object',
  ariaThumbLabel: '(array|function|string|null)',
  clickableTicks: 'boolean',
  disabled: 'boolean',
  distance: 'number',
  list: '(string|null)',
  max: 'number',
  min: 'number',
  name: '(array|string|null)',
  sanitize: 'boolean',
  sanitizeFn: '(null|function)',
  step: '(number|string)',
  ticks: '(array|boolean|string)',
  tooltipClass: 'string',
  tooltips: '(boolean|string)',
  tooltipsFormat: '(function|null)',
  track: '(boolean|string)',
  validationState: '(string|null|undefined)',
  value: '(array|number)',
  vertical: 'boolean'
}

/**
 * Class definition
 */

class RangeSlider extends BaseComponent {
  protected declare _changedValues: number[]
  protected declare _config: RangeSliderConfig
  protected declare _disabled: boolean
  protected declare _fieldsetWatch: HTMLElement
  protected declare _hostAttributes: Map<string, string>
  protected declare _inputs: HTMLInputElement[]
  protected declare _press: RangeSliderPress | null
  protected declare _startValues: number[]
  protected declare _thumbs: HTMLElement[]
  protected declare _tickPoints: RangeTickPoint[]
  protected declare _ticks: HTMLElement | null
  protected declare _tooltips: HTMLElement[]
  protected declare _validation: FieldValidation
  protected declare _values: number[]
  protected declare _wrapper: HTMLElement | null
  protected declare _onChange: (event: Event) => void
  protected declare _onInput: (event: Event) => void
  protected declare _onKeydown: (event: Event) => void
  protected declare _onPointerDown: (event: Event) => void
  protected declare _onPress: (event: Event) => void

  constructor(element?: string | Element | null, config?: Partial<RangeSliderConfig> | null) {
    super(element, config)

    if (!this._element) {
      return
    }

    this._checkOrder(this._config.value as number[])
    this._changedValues = []
    this._disabled = this._config.disabled
    this._inputs = []
    this._press = null
    this._startValues = [...(this._config.value as number[])]
    this._thumbs = []
    this._tickPoints = []
    this._ticks = null
    this._tooltips = []
    this._validation = new FieldValidation(this._element, {
      config: () => this._config,
      fields: () => this._inputs,
      frames: () => [this._element, ...this._inputs],
      invalidTargets: () => this._inputs,
      pageDescribed: () => this._inputs,
      restore: () => this._restoreValue()
    })
    this._values = []
    this._wrapper = null
    this._hostAttributes = new Map()
    this._readHostAttributes()

    this._element.setAttribute('role', 'group')

    this._onInput = event => {
      const index = this._inputs.indexOf(event.target as HTMLInputElement)

      if (index !== -1) {
        this._setValue(index, Number(this._inputs[index].value))
      }
    }

    this._onChange = event => {
      if (this._inputs.includes(event.target as HTMLInputElement) && this._isChanged(this._changedValues)) {
        this._setChangedValues()
        EventHandler.trigger(this._element, EVENT_CHANGE, { value: [...this._values] })
      }
    }

    this._onKeydown = event => this._keydown(event as KeyboardEvent)
    this._onPointerDown = event => this._pointerDown(event as PointerEvent)
    this._onPress = event => this._pressEvent(event as PointerEvent)
    this._build(this._config.value as number[])
    this._fieldsetWatch = watchFieldset(this._wrapper!, () => {
      this._updateClickableTicks()
      this._validation.update()
    }, () => this._releasePress())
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
    this._config = this._getConfig({ ...this._config, validationState }) as RangeSliderConfig
    this._validation.update()
  }

  setValue(value: RangeSliderConfig['value']): void {
    const values: number[] = this._normalizeValue(value)
    this._typeCheckConfig({ value: values }, { value: DefaultType.value })
    this._checkOrder(values)

    if (values.length !== this._inputs.length) {
      this._rebuild(values)
      return
    }

    this._setValues(values, false)

    if (this._press) {
      this._press.start = [...this._values]
    }

    this._setChangedValues()
  }

  override dispose(): void {
    if (!this._element) {
      return
    }

    this._fieldsetWatch.remove()
    this._validation.dispose()
    this._teardown()
    super.dispose()
  }

  // Private
  _setDisabled(disabled: boolean): void {
    if (disabled === this._disabled) {
      return
    }

    this._disabled = disabled

    if (disabled) {
      this._releasePress()
    }

    for (const input of this._inputs) {
      input.disabled = disabled
    }

    this._updateClickableTicks()
    this._validation.update()
  }

  _build(values: number[]): void {
    const { tooltipClass, tooltips, vertical } = this._config

    this._wrapper = document.createElement('div')
    this._wrapper.className = CLASS_NAME_FORM_RANGE
    this._wrapper.classList.toggle(CLASS_NAME_FORM_RANGE_VERTICAL, vertical)
    this._values = normalizeValues(values, this._grid())
    this._inputs = this._values.map((value, index) => this._createInput(index, value))
    this._thumbs = this._inputs.map(input => {
      const thumb = document.createElement('div')
      thumb.className = CLASS_NAME_FORM_RANGE_THUMB
      thumb.append(input)
      return thumb
    })

    for (const [index, input] of this._inputs.entries()) {
      this._nameInput(input, index)
    }

    this._wrapper.append(...this._thumbs)
    this._element.append(this._wrapper)

    if (tooltips) {
      const placement = vertical ? CLASS_NAME_TOOLTIP_START : CLASS_NAME_TOOLTIP_TOP

      for (const thumb of this._thumbs) {
        const tooltip = createTooltip(placement, tooltipClass, tooltips === 'always')
        thumb.after(tooltip)
        this._tooltips.push(tooltip)
      }
    }

    this._tickPoints = this._inputs.length > 0 ? getTickPoints(this._config, this._config.ticks, this._config.list) : []

    if (this._tickPoints.length > 0) {
      this._ticks = createTicks(this._tickPoints, vertical)
      this._updateClickableTicks()
      this._wrapper.append(this._ticks)
    }

    this._addEventListeners()
    this._update()
    this._setChangedValues()
    this._validation.refresh()
  }

  _rebuild(values: number[]): void {
    const focused = this._inputs.findIndex(input => containsFocus(input))

    this._teardown()
    this._build(values)
    this._inputs[Math.min(focused, this._inputs.length - 1)]?.focus()
  }

  _teardown(): void {
    this._releasePress()

    if (this._wrapper) {
      EventHandler.off(this._wrapper, EVENT_INPUT, SELECTOR_INPUT, this._onInput)
      EventHandler.off(this._wrapper, EVENT_CHANGE, SELECTOR_INPUT, this._onChange)
      EventHandler.off(this._wrapper, EVENT_KEYDOWN, SELECTOR_INPUT, this._onKeydown)
      EventHandler.off(this._wrapper, EVENT_POINTERDOWN, this._onPointerDown)
    }

    this._wrapper?.remove()
    this._inputs = []
    this._thumbs = []
    this._tickPoints = []
    this._ticks = null
    this._tooltips = []
    this._wrapper = null
  }

  _addEventListeners(): void {
    const wrapper = this._wrapper!

    // Delegated handlers run in the capture phase, so the order is kept before listeners on the inputs see the value
    EventHandler.on(wrapper, EVENT_INPUT, SELECTOR_INPUT, this._onInput)
    EventHandler.on(wrapper, EVENT_CHANGE, SELECTOR_INPUT, this._onChange)
    EventHandler.on(wrapper, EVENT_KEYDOWN, SELECTOR_INPUT, this._onKeydown)
    EventHandler.on(wrapper, EVENT_POINTERDOWN, this._onPointerDown)
  }

  _createInput(index: number, value: number): HTMLInputElement {
    const { step, vertical } = this._config
    const input = document.createElement('input')
    input.type = 'range'
    input.className = CLASS_NAME_FORM_RANGE_INPUT
    input.step = `${step}`
    input.defaultValue = `${this._startValues[index] ?? value}`
    input.disabled = this._disabled

    const name = Array.isArray(this._config.name) ?
      this._config.name[index] :
      this._config.name && `${this._config.name}-${index}`

    if (name !== undefined && name !== null && name !== '') {
      input.name = String(name)
    }

    if (vertical) {
      input.setAttribute('aria-orientation', 'vertical')
    }

    const invalidFeedback = this._hostAttributes.get(ATTRIBUTE_INVALID_FEEDBACK)

    if (invalidFeedback) {
      input.setAttribute(ATTRIBUTE_INVALID_FEEDBACK, invalidFeedback)
    }

    return input
  }

  _readHostAttributes(): void {
    for (const name of HOST_ATTRIBUTES) {
      const value = this._element.getAttribute(name)

      if (value !== null) {
        this._hostAttributes.set(name, value)
      }
    }
  }

  _nameInput(input: HTMLInputElement, index: number): void {
    const handleLabel = this._ariaThumbLabel(index)
    const label = this._hostAttributes.get('aria-label')
    const labelledBy = this._hostAttributes.get('aria-labelledby')

    if (this._inputs.length > 1) {
      if (handleLabel) {
        input.setAttribute('aria-label', handleLabel)
      }

      return
    }

    if (labelledBy && handleLabel) {
      input.id = getUID(`${NAME}-handle-`)
      input.setAttribute('aria-labelledby', joinIds(labelledBy, input.id))
      input.setAttribute('aria-label', handleLabel)
      return
    }

    const name = [label, handleLabel].filter(Boolean).join(' ')

    if (name) {
      input.setAttribute('aria-label', name)
    }

    if (labelledBy) {
      input.setAttribute('aria-labelledby', labelledBy)
    }
  }

  _ariaThumbLabel(index: number): string | null {
    const total = this._inputs.length
    const { ariaThumbLabel } = this._config
    const given = typeof ariaThumbLabel === 'function' ? ariaThumbLabel(index, total) : (ariaThumbLabel as string[] | null)?.[index]

    if (given) {
      return given
    }

    if (total === 1) {
      return null
    }

    if (total === 2) {
      return index === 0 ? 'Minimum value' : 'Maximum value'
    }

    return `Value ${index + 1}`
  }

  _updateClickableTicks(): void {
    this._ticks?.classList.toggle(CLASS_NAME_TICKS_CLICKABLE, this._config.clickableTicks && this._inputs.some(input => !input.matches(':disabled')))
  }

  _isChanged(values: number[]): boolean {
    return values.length !== this._values.length || this._values.some((value, index) => value !== values[index])
  }

  _setChangedValues(): void {
    this._changedValues = [...this._values]
  }

  _restoreValue(): void {
    const isRebuilt = this._startValues.length !== this._inputs.length

    if (isRebuilt) {
      this._rebuild(this._startValues)
    }

    const isChanged = isRebuilt || this._setValues(this._startValues, false)
    this._setChangedValues()

    if (isChanged) {
      EventHandler.trigger(this._element, EVENT_CHANGE, { value: [...this._values] })
    }
  }

  _checkOrder(values: number[]): void {
    if (!isOrdered(values, this._grid())) {
      throw new TypeError(`${NAME.toUpperCase()}: Option "value" provided value "${values}" but expected values in ascending order, at least "distance" apart.`)
    }
  }

  _grid(): RangeGrid {
    const {
      distance, max, min, step
    } = this._config

    return {
      distance, max, min, step: step === 'any' ? step : getStepSize(step, min, max)
    }
  }

  _ratio(value: number): number {
    const { max, min } = this._config

    return max > min ? (value - min) / (max - min) : 0
  }

  _ratios(): number[] {
    return this._values.map(value => this._ratio(value))
  }

  _setValue(index: number, value: number): boolean {
    const grid = this._grid()
    const { max, min } = getThumbBounds(this._values, index, grid)

    return this._setValues(this._values.with(index, sanitizeValue(value, min, max, grid.step)), true)
  }

  _setValues(values: number[], byUser: boolean): boolean {
    const next = normalizeValues(values, this._grid())
    const isChanged = this._isChanged(next)
    this._values = next
    this._update()

    if (byUser && isChanged) {
      this._validation.update()
      EventHandler.trigger(this._element, EVENT_INPUT, { value: [...this._values] })
    }

    return isChanged
  }

  _update(): void {
    const {
      max, min, step, tooltipsFormat, track
    } = this._config
    const grid = this._grid()
    const stepSize = getStepSize(step, min, max)
    const ratios = this._ratios()

    if (track && this._values.length > 0) {
      if (this._values.length > 1) {
        this._wrapper!.style.setProperty(PROPERTY_FILL_START, `${Math.min(...ratios)}`)
      }

      this._wrapper!.style.setProperty(PROPERTY_FILL, `${Math.max(...ratios)}`)
    }

    for (const [index, input] of this._inputs.entries()) {
      const value = this._values[index]
      const bounds = getThumbBounds(this._values, index, grid)
      const thumb = this._thumbs[index]
      const tooltip = this._tooltips[index]

      input.min = `${bounds.min}`
      input.max = `${bounds.max}`
      setInputValue(input, value)
      thumb.style.setProperty(PROPERTY_THUMB_POSITION, `${ratios[index]}`)

      const html = sanitizeByConfig(this._format(value), this._config)

      if (tooltip) {
        tooltip.style.setProperty(PROPERTY_FILL, `${ratios[index]}`)
        tooltip.lastElementChild!.innerHTML = html
      }

      const label = getTickLabel(this._tickPoints, value, stepSize)
      const text = getValueText(value, label, typeof tooltipsFormat === 'function' ? html : null)

      if (text === null) {
        input.removeAttribute('aria-valuetext')
      } else {
        input.setAttribute('aria-valuetext', text)
      }

      if (this._inputs.length > 1) {
        thumb.style.zIndex = `${getStackOrder(ratios[index], index, this._inputs.length)}`
      }
    }
  }

  _format(value: number): string {
    return typeof this._config.tooltipsFormat === 'function' ? this._config.tooltipsFormat(value) : String(value)
  }

  _move(index: number, value: number): boolean {
    if (!this._setValue(index, value)) {
      return false
    }

    this._inputs[index].dispatchEvent(new Event('input', { bubbles: true }))
    return true
  }

  _keydown(event: KeyboardEvent): void {
    const index = this._inputs.indexOf(event.target as HTMLInputElement)

    if (this._disabled || index === -1) {
      return
    }

    const {
      max, min, step, vertical
    } = this._config
    const value = getKeyValue(event.key, this._values[index], {
      bounds: getThumbBounds(this._values, index, this._grid()),
      rtl: !vertical && isRTL(this._wrapper!),
      span: max - min,
      step: getStepSize(step, min, max)
    })

    if (value === null) {
      return
    }

    event.preventDefault()

    if (this._move(index, value)) {
      this._inputs[index].dispatchEvent(new Event('change', { bubbles: true }))
    }
  }

  _pointerDown(event: PointerEvent): void {
    if (event.button !== 0 || this._press || this._inputs.length === 0 || this._inputs[0].matches(':disabled')) {
      return
    }

    const { max, min, vertical } = this._config
    const target = event.target as Element
    const rect = getTrackRect(this._wrapper!)
    const thumb = getThumbSize(this._wrapper!)
    const rtl = isRTL(this._wrapper!)
    const held = this._thumbs.indexOf(target.closest?.(SELECTOR_THUMB) as HTMLElement)

    if (held !== -1) {
      this._startPress(event, held, rect, thumb, getGrabOffset(event, rect, {
        ratio: this._ratios()[held], rtl, size: thumb, vertical
      }))
      return
    }

    const tick = target.closest?.(SELECTOR_TICK)

    if (tick && this._ticks?.contains(tick)) {
      if (this._ticks.classList.contains(CLASS_NAME_TICKS_CLICKABLE)) {
        this._pressValue(event, Number(tick.getAttribute('data-coreui-value')), rect, thumb)
      }

      return
    }

    const inside = event.clientX >= rect.left && event.clientX <= rect.right && event.clientY >= rect.top && event.clientY <= rect.bottom

    if (event.target !== this._wrapper || !inside) {
      return
    }

    this._pressValue(event, min + (getRatioAt(event, rect, thumb, vertical, rtl) * (max - min)), rect, thumb)
  }

  _pressValue(event: PointerEvent, value: number, rect: DOMRect, thumb: number): void {
    const index = getNearestIndex(this._ratios(), this._ratio(value))
    this._startPress(event, index, rect, thumb, { x: 0, y: 0 })
    this._move(index, value)
  }

  _startPress(event: PointerEvent, index: number, rect: DOMRect, thumb: number, grab: RangeSliderPress['grab']): void {
    const size = thumb / ((this._config.vertical ? rect.height : rect.width) - thumb)

    event.preventDefault()
    this._press = {
      grab, index, pile: getPile(this._ratios(), index, size), pointerId: event.pointerId, rect, start: [...this._values], thumb
    }

    for (const type of EVENTS_PRESS) {
      EventHandler.on(document, type, this._onPress)
    }

    this._inputs[index].focus({ focusVisible: false, preventScroll: true })
  }

  _pressEvent(event: PointerEvent): void {
    const press = this._press

    if (!press || event.pointerId !== press.pointerId) {
      return
    }

    if (event.type === 'pointermove') {
      this._drag(press, event)
      return
    }

    this._releasePress()

    for (const [index, input] of this._inputs.entries()) {
      if (this._values[index] !== press.start[index]) {
        input.dispatchEvent(new Event('change', { bubbles: true }))
      }
    }
  }

  _drag(press: RangeSliderPress, event: PointerEvent): void {
    const {
      grab, pile, rect, thumb
    } = press
    const { max, min, vertical } = this._config
    const point = { clientX: event.clientX - grab.x, clientY: event.clientY - grab.y }
    const ratio = getRatioAt(point, rect, thumb, vertical, isRTL(this._wrapper!))
    const value = min + (ratio * (max - min))

    if (!this._move(press.index, value)) {
      let next = press.index

      if (value > this._values[pile.last]) {
        next = pile.last
      } else if (value < this._values[pile.first]) {
        next = pile.first
      }

      if (next !== press.index && this._move(next, value)) {
        press.index = next
        this._inputs[next].focus({ focusVisible: false, preventScroll: true })
      }
    }

    const isMoved = this._values[press.index] !== press.start[press.index]

    if (isMoved && (press.index === pile.last ? ratio > pile.to : ratio < pile.from)) {
      pile.first = press.index
      pile.last = press.index
    }
  }

  _releasePress(): void {
    this._press = null

    for (const type of EVENTS_PRESS) {
      EventHandler.off(document, type, this._onPress)
    }
  }

  override _configAfterMerge(config: any): any {
    if (config.tooltips === null) {
      config.tooltips = true
    }

    if (typeof config.ticks === 'number') {
      config.ticks = String(config.ticks)
    }

    if (typeof config.ticks === 'string') {
      config.ticks = config.ticks.split(/,\s*/)
    }

    if (typeof config.ariaThumbLabel === 'string') {
      config.ariaThumbLabel = config.ariaThumbLabel.split(/,\s*/)
    }

    if (typeof config.name === 'string' && config.name.includes(',')) {
      config.name = config.name.split(/,\s*/)
    }

    config.value = this._normalizeValue(config.value)

    return config
  }

  _normalizeValue(value: any): any {
    if (typeof value === 'number') {
      return [value]
    }

    if (typeof value === 'string') {
      return value.split(/,\s*/).map(Number)
    }

    return Array.isArray(value) ? [...value] : value
  }

  // Static
  static jQueryInterface(this: any, config: any, ...args: any[]): any {
    return jQueryDispatch(this, RangeSlider, config, args)
  }
}

/**
 * Data API implementation
 */

onDocumentReady(window, EVENT_LOAD_DATA_API, () => {
  for (const element of SelectorEngine.find(SELECTOR_DATA_RANGE_SLIDER)) {
    RangeSlider.getOrCreateInstance(element)
  }
})

/**
 * jQuery
 */

defineJQueryPlugin(RangeSlider)

export default RangeSlider
export type { RangeSliderConfig }
