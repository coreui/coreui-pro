/**
 * --------------------------------------------------------------------------
 * CoreUI PRO date-range-picker.js
 * License (https://coreui.io/pro/license/)
 * --------------------------------------------------------------------------
 */

import PickerBase from './picker-base.js'
import Calendar, { type CalendarConfig } from './calendar.js'
import type { DateInputConfig } from './date-input.js'
import DateRangeInput, { type DateRangeInputConfig } from './date-range-input.js'
import EventHandler from './dom/event-handler.js'
import SelectorEngine from './dom/selector-engine.js'
import { holdAnnouncements } from './util/announce.js'
import { onDocumentReady } from './util/component-functions.js'
import { containsFocus } from './util/focus.js'
import type { ValidationState } from './util/form-validation.js'
import {
  constrainDate, convertToLimitDate, formatSelectionRangeName, getDateBySelectionType, isSameDateAs, type SelectionTypes, setTimeFromDate
} from './util/calendar.js'
import { getPickerFormat } from './util/date-sections.js'
import {
  CALENDAR_ICON, CLEANER_ICON, SEPARATOR_ICON, SEPARATOR_ICON_RTL
} from './util/icons.js'
import { defineJQueryPlugin, jQueryDispatch } from './util/index.js'
import { type SanitizerAllowList, SVGAllowlist } from './util/sanitizer.js'

/**
 * Constants
 */

const NAME = 'date-range-picker'
const DATA_KEY = 'coreui.date-range-picker'
const EVENT_KEY = `.${DATA_KEY}`
const DATA_API_KEY = '.data-api'

const EVENT_END_DATE_CHANGE = `endDateChange${EVENT_KEY}`
const EVENT_START_DATE_CHANGE = `startDateChange${EVENT_KEY}`
const EVENT_LOAD_DATA_API = `load${EVENT_KEY}${DATA_API_KEY}`

const CLASS_NAME_CALENDAR = 'date-picker-calendar'
const CLASS_NAME_CALENDARS = 'date-picker-calendars'
const CLASS_NAME_DATE_PICKER = 'date-picker'
const CLASS_NAME_DATE_RANGE_PICKER = 'date-range-picker'
const CLASS_NAME_PICKER = 'picker'
const CLASS_NAME_RANGES = 'date-picker-ranges'

const SELECTOR_DATA_DATE_RANGE_PICKER = '[data-coreui-date-range-picker]'
const SELECTOR_TEMPLATE_RANGES = 'template[data-coreui-template="ranges"]'

type DateRangePickerConfig = {
  allowList: SanitizerAllowList,
  ariaCleanerLabel: string,
  ariaEndLabel: string,
  ariaPickerLabel: string,
  ariaPopupLabel: string,
  ariaStartLabel: string,
  calendarOptions: Partial<CalendarConfig>,
  calendars: number,
  cleaner: boolean,
  cleanerIcon: string,
  container: Element | boolean | string,
  disabled: boolean,
  endDate: Date | string | null,
  endFloatingLabel: string | null,
  endName: string | null,
  format: DateInputConfig['format'],
  inputOptions: Partial<DateInputConfig>,
  invalid: boolean,
  locale: string,
  maxDate: Date | string | null,
  minDate: Date | string | null,
  pickerIcon: string | boolean,
  readonly: boolean,
  sanitize: boolean,
  sanitizeFn: ((unsafeHtml: string) => string) | null,
  selectionType: SelectionTypes,
  separatorIcon: string,
  separatorIconRtl: string,
  size: string | null,
  startDate: Date | string | null,
  startFloatingLabel: string | null,
  startName: string | null,
  valid: boolean,
  validationState: ValidationState | null
}

type DateRangePickerOptions = Partial<DateRangePickerConfig>
  & Partial<Omit<CalendarConfig, keyof DateRangePickerConfig | 'range' | 'selectEndDate'>>
  & Partial<Omit<DateRangeInputConfig, keyof DateRangePickerConfig>>

const Default: DateRangePickerConfig = {
  allowList: SVGAllowlist,
  ariaCleanerLabel: 'Clear date range',
  ariaEndLabel: 'End date',
  ariaPickerLabel: 'Toggle calendar',
  ariaPopupLabel: 'Calendar',
  ariaStartLabel: 'Start date',
  calendarOptions: {},
  calendars: 2,
  cleaner: true,
  cleanerIcon: CLEANER_ICON,
  container: false,
  disabled: false,
  endDate: null,
  endFloatingLabel: null,
  endName: null,
  format: null,
  inputOptions: {},
  invalid: false,
  locale: navigator.language,
  maxDate: null,
  minDate: null,
  pickerIcon: true,
  readonly: false,
  sanitize: true,
  sanitizeFn: null,
  selectionType: 'day',
  separatorIcon: SEPARATOR_ICON,
  separatorIconRtl: SEPARATOR_ICON_RTL,
  size: null,
  startDate: null,
  startFloatingLabel: null,
  startName: null,
  valid: false,
  validationState: null
}

const ORIGINAL_DEFAULT: DateRangePickerConfig = { ...Default }

const DefaultType: Record<string, string> = {
  allowList: 'object',
  ariaCleanerLabel: 'string',
  ariaEndLabel: 'string',
  ariaPickerLabel: 'string',
  ariaPopupLabel: 'string',
  ariaStartLabel: 'string',
  calendarOptions: 'object',
  calendars: 'number',
  cleaner: 'boolean',
  cleanerIcon: 'string',
  container: '(string|element|boolean)',
  disabled: 'boolean',
  endDate: '(date|string|null)',
  endFloatingLabel: '(string|null)',
  endName: '(string|null)',
  format: '(function|string|null)',
  inputOptions: 'object',
  invalid: 'boolean',
  locale: 'string',
  maxDate: '(date|string|null)',
  minDate: '(date|string|null)',
  pickerIcon: '(string|boolean)',
  readonly: 'boolean',
  sanitize: 'boolean',
  sanitizeFn: '(function|null)',
  selectionType: 'string',
  separatorIcon: 'string',
  separatorIconRtl: 'string',
  size: '(string|null)',
  startDate: '(date|string|null)',
  startFloatingLabel: '(string|null)',
  startName: '(string|null)',
  valid: 'boolean',
  validationState: '(string|null|undefined)'
}

/**
 * Class definition
 */

class DateRangePicker extends PickerBase {
  protected declare _frameElement: HTMLElement
  protected declare _rangesTemplate: any
  protected declare _calendar: any
  protected declare _calendarElement: any
  protected declare _selectEndDate: any

  constructor(element?: string | Element | null, config?: DateRangePickerOptions | null) {
    super(element, config)

    this._rangesTemplate = SelectorEngine.findOne(SELECTOR_TEMPLATE_RANGES, this._element)
    this._calendar = null
    this._calendarElement = null
    this._selectEndDate = false

    this._createDateRangePicker()
    this._nameToggle()
    this._createPopup()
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
  getStartDate(): Date | null {
    return this._input?.getStartDate() ?? null
  }

  getEndDate(): Date | null {
    return this._input?.getEndDate() ?? null
  }

  setEndDate(endDate: Date | null): void {
    this._typeCheckConfig({ endDate }, { endDate: DefaultType.endDate })
    this._applyRange(() => this._input.setEndDate(this._toDate(endDate)))
  }

  setRange(startDate: Date | null, endDate: Date | null): void {
    this._typeCheckConfig({ endDate, startDate }, { endDate: DefaultType.endDate, startDate: DefaultType.startDate })
    this._applyRange(() => this._input.setRange(this._toDate(startDate), this._toDate(endDate)))
  }

  setStartDate(startDate: Date | null): void {
    this._typeCheckConfig({ startDate }, { startDate: DefaultType.startDate })
    this._applyRange(() => this._input.setStartDate(this._toDate(startDate)))
  }

  override _emptyValue(): void {
    this._input.clear()
    this._setSelectEndDate(false)
  }

  reset(): void {
    this._input.reset()
    this._showRange()
    this._setSelectEndDate(false)
  }

  override getContext(): Record<string, any> {
    return {
      ...this._baseContext(),
      endDate: this.getEndDate(),
      endError: this._input._endInput._getOwnError(),
      isDateSelectable: (date: Date | null) => this._input.isDateSelectable(date),
      setRange: (startDate: Date | null, endDate: Date | null) => this._applyRange(() => this._input.setRange(this._toDate(startDate), this._toDate(endDate), true)),
      startDate: this.getStartDate(),
      startError: this._input._startInput._getOwnError()
    }
  }

  override _listeningElements(): (Element | null)[] {
    return [...super._listeningElements(), this._frameElement]
  }

  override _disposeParts(): void {
    this._calendar?.dispose()
  }

  // Private
  _applyRange(write: () => void): void {
    write()
    this._showRange()
    this._nameToggle()
    this._setSelectEndDate(false)
  }

  override _originalDefault(): Record<string, any> {
    return ORIGINAL_DEFAULT
  }

  _setSelectEndDate(isEnd: boolean): void {
    const value = isEnd && !this._input._startInput._rejected

    if (this._selectEndDate === value && !this._calendar?._anchorDate) {
      return
    }

    this._selectEndDate = value
    this._calendar?.setSelectEndDate(value)
  }

  _showRange(): void {
    this._calendar?.setRange(this.getStartDate(), this.getEndDate())
  }

  override _syncParts(inPlace = false): void {
    if (this._deferParts()) {
      return
    }

    const startDate = this.getStartDate()
    const endDate = this.getEndDate()

    if (inPlace) {
      this._calendar?._showSelection(startDate, endDate)
      return
    }

    if (this._calendar && !isSameDateAs(this._calendar._startDate, startDate)) {
      this._calendar.setStartDate(startDate)
    }

    if (this._calendar && !isSameDateAs(this._calendar._endDate, endDate)) {
      this._calendar.setEndDate(endDate)
    }
  }

  _createDateRangePicker(): void {
    this._element.classList.add(CLASS_NAME_DATE_PICKER, CLASS_NAME_DATE_RANGE_PICKER, CLASS_NAME_PICKER)

    this._element.setAttribute('role', 'group')

    const describedBy = this._element.getAttribute('aria-describedby')
    const inputGroup = document.createElement('div')

    if (describedBy !== null) {
      inputGroup.setAttribute('aria-describedby', describedBy)
      this._writeAdoptedAttribute(this._element, 'aria-describedby', null)
    }

    this._element.append(inputGroup)
    this._createdElements.push(inputGroup)
    this._frameElement = inputGroup

    const format = getPickerFormat(this._config.format, this._config.selectionType)

    this._input = new DateRangeInput(inputGroup, this._forwardConfig(DateRangeInput, {
      disabled: this._config.disabled,
      endDate: this._config.endDate,
      locale: this._config.locale,
      size: this._config.size,
      startDate: this._config.startDate,
      validationState: null,
      ...(format ? { format } : {})
    }, { inputOptions: { ...this._config.inputOptions, readonly: this._config.readonly } }))
    inputGroup.setAttribute('role', 'none')
    this._validation.adopt(this._input._validation)

    for (const [name, eventName] of [['startDateChange', EVENT_START_DATE_CHANGE], ['endDateChange', EVENT_END_DATE_CHANGE]]) {
      EventHandler.on(inputGroup, DateRangeInput.eventName(name), (event: any) => {
        this._nameToggle()
        this._syncParts()
        this._triggerDateChange(eventName, event.date, event.error)
      })
    }

    this._appendCleaner(inputGroup, this._config.ariaCleanerLabel)
    this._appendToggle(inputGroup, this._config.ariaPickerLabel, CALENDAR_ICON)

    this._calendarElement = this._createDiv(CLASS_NAME_CALENDAR)
    const calendars = this._createDiv(CLASS_NAME_CALENDARS, this._calendarElement)
    const ranges = this._rangesTemplate && this._createDiv(CLASS_NAME_RANGES, this._rangesTemplate.content.cloneNode(true))
    this._createMenu(CLASS_NAME_DATE_PICKER, ranges ? [ranges, calendars] : [calendars])
  }

  override _onPopupShow(): void {
    if (containsFocus(this._input.getEndElement())) {
      this._setSelectEndDate(true)
    }

    const startDate = this.getStartDate()
    const endDate = this.getEndDate()

    this._calendar?.dispose()
    this._calendar = new Calendar(this._calendarElement, this._forwardConfig(Calendar, {
      calendars: this._config.calendars,
      endDate,
      locale: this._config.locale,
      range: true,
      selectEndDate: this._selectEndDate,
      startDate
    }, {
      ...this._config.calendarOptions,
      ...((startDate ?? endDate) && { calendarDate: this._selectEndDate && endDate ? constrainDate(endDate, convertToLimitDate(this._config.minDate, this._config.selectionType), convertToLimitDate(this._config.maxDate, this._config.selectionType)) : null })
    }))
    this._calendar._toggle = this._footerTemplate ? null : this._toggleElement

    EventHandler.on(this._calendar._element, 'selectEndChange.coreui.calendar', event => {
      this._selectEndDate = event.value
    })

    EventHandler.on(this._calendar._element, 'endDateChange.coreui.calendar', event => {
      const shownDate = this._calendar._calendarDate

      this._input.setRange(setTimeFromDate(this._calendar._startDate, this.getStartDate()), setTimeFromDate(event.dateObject, this.getEndDate()), true)

      if (!this._element) {
        return
      }

      if (this._calendar._calendarDate !== shownDate && isSameDateAs(this._calendar._endDate, event.dateObject)) {
        this._calendar.setCalendarDate(shownDate)
      }

      if (!this._footerTemplate) {
        this.hide()
        holdAnnouncements()
      }
    })
  }

  override _onPopupHide(): void {
    this._setSelectEndDate(false)
  }

  _nameToggle(): void {
    if (!this._toggleElement) {
      return
    }

    const start = this.getStartDate()
    const end = this.getEndDate()
    const name = start && end && formatSelectionRangeName(start, end, this._forwardConfig(Calendar, { locale: this._config.locale }, this._config.calendarOptions))

    this._toggleElement.setAttribute('aria-label', name ? `${this._config.ariaPickerLabel}, ${name}` : this._config.ariaPickerLabel)
  }

  _triggerDateChange(eventName: string, date: Date | null, error: string | null): void {
    EventHandler.trigger(this._element, eventName, { date, error, formattedDate: getDateBySelectionType(date, this._config.selectionType) })
  }

  override _addEventListeners(): void {
    super._addEventListeners()

    const eventName = this.constructor.eventName('focusin')

    EventHandler.on(this._input.getStartElement(), eventName, () => {
      this._setSelectEndDate(false)
    })

    EventHandler.on(this._frameElement, this.constructor.eventName('click'), (event: any) => {
      if (this._input._getHostChild(this._input.getEndElement()).contains(event.target)) {
        this._setSelectEndDate(true)
      }
    })
  }

  override _popupAnchor(): HTMLElement {
    return this._frameElement
  }

  override _stateFrames(): Element[] {
    return [this._element]
  }

  // Static
  static jQueryInterface(this: any, config: any, ...args: any[]): void {
    return jQueryDispatch(this, DateRangePicker, config, args)
  }
}

/**
 * Data API implementation
 */

onDocumentReady(window, EVENT_LOAD_DATA_API, () => {
  for (const element of SelectorEngine.find(SELECTOR_DATA_DATE_RANGE_PICKER)) {
    DateRangePicker.getOrCreateInstance(element)
  }
})

/**
 * jQuery
 */

defineJQueryPlugin(DateRangePicker)

export default DateRangePicker
export type { DateRangePickerConfig }
