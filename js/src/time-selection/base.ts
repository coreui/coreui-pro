/**
 * --------------------------------------------------------------------------
 * CoreUI PRO time-selection/base.js
 * License (https://coreui.io/pro/license/)
 * --------------------------------------------------------------------------
 */

import EventHandler from '../dom/event-handler.js'
import SelectorEngine from '../dom/selector-engine.js'
import Config from '../util/config.js'
import { constrainDate } from '../util/calendar.js'
import { convertValue, getDayPeriodNames, getInclusiveMax, getReferenceToday } from '../util/date-sections.js'
import {
  convert12hTo24h,
  type FormattedPartial,
  getLocalizedTimePartials,
  getSelectedHour,
  getSelectedMinutes,
  getSelectedSeconds,
  isTimeOutsideLimits
} from '../util/time.js'
import { execute } from '../util/index.js'

/**
 * Constants
 */

const NAME = 'time-selection'

const EVENT_KEY = '.coreui.time-selection'
const EVENT_FOCUSIN = `focusin${EVENT_KEY}`
const EVENT_KEYDOWN = `keydown${EVENT_KEY}`

type TimeSelectionConfig = {
  ariaSelectHoursLabel: string,
  ariaSelectMeridiemLabel: string,
  ariaSelectMinutesLabel: string,
  ariaLabel: string,
  ariaSelectSecondsLabel: string,
  disabled: boolean,
  hourCycle: string | null,
  hours: number[] | ((hour: number) => boolean) | null,
  locale: string,
  maxDate: Date | string | null,
  minDate: Date | string | null,
  minutes: number[] | boolean | ((minute: number) => boolean),
  onChange: ((...args: any[]) => void) | null,
  referenceYear: number | null,
  seconds: number[] | boolean | ((second: number) => boolean),
  time: Date | null
}

const Default: TimeSelectionConfig = {
  ariaSelectHoursLabel: 'Select hours',
  ariaSelectMeridiemLabel: 'Select AM/PM',
  ariaSelectMinutesLabel: 'Select minutes',
  ariaLabel: 'Time',
  ariaSelectSecondsLabel: 'Select seconds',
  disabled: false,
  hourCycle: null,
  hours: null,
  locale: 'default',
  maxDate: null,
  minDate: null,
  minutes: true,
  onChange: null,
  referenceYear: null,
  seconds: true,
  time: null
}

const DefaultType = {
  ariaSelectHoursLabel: 'string',
  ariaSelectMeridiemLabel: 'string',
  ariaSelectMinutesLabel: 'string',
  ariaLabel: 'string',
  ariaSelectSecondsLabel: 'string',
  disabled: 'boolean',
  hourCycle: '(string|null)',
  hours: '(array|function|null)',
  locale: 'string',
  maxDate: '(date|string|null)',
  minDate: '(date|string|null)',
  minutes: '(array|boolean|function)',
  onChange: '(function|null)',
  referenceYear: '(number|null)',
  seconds: '(array|boolean|function)',
  time: '(date|null)'
}

/**
 * Class definition
 */

abstract class TimeSelection extends Config {
  protected declare _element: HTMLElement | null
  protected declare _config: TimeSelectionConfig
  protected declare _partials: any
  protected declare _date: Date | null
  protected declare _ampm: string
  protected declare _maxDate: Date | null
  protected declare _minDate: Date | null

  constructor(element?: string | Element | null, config?: Partial<TimeSelectionConfig> | null) {
    super()
    this._element = element as HTMLElement
    this._config = this._getConfig(config) as typeof Default
    this._date = this._config.time as Date | null

    this._render()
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
  getTime(): Date | null {
    return this._date
  }

  setTime(time: Date | null): void {
    this._holdTime(time)
    this._scrollToSelection()
  }

  setConfig(config: Partial<TimeSelectionConfig> | null): void {
    this._config = this._getConfig({ ...this._config, ...config }) as typeof Default
    this._date = this._config.time as Date | null
    this._render()
  }

  dispose(): void {
    EventHandler.off(this._element, EVENT_FOCUSIN)
    EventHandler.off(this._element, EVENT_KEYDOWN)
    this._element!.replaceChildren()
    this._element = null
  }

  // Private
  _holdTime(time: Date | null): void {
    this._config.time = time as any
    this._date = time
    this._ampm = this._dayPeriod()
    this._markTime()
  }

  _ampmOption(): 'auto' | boolean {
    return this._config.hourCycle === null ? 'auto' : this._config.hourCycle === 'h12'
  }

  _render(): void {
    this._element!.setAttribute('role', 'group')
    this._element!.setAttribute('aria-label', this._config.ariaLabel as string)

    this._minDate = convertValue(this._config.minDate as Date | string | null, 'datetime', this._config.locale)
    this._maxDate = getInclusiveMax(convertValue(this._config.maxDate as Date | string | null, 'datetime', this._config.locale))
    this._partials = getLocalizedTimePartials(
      this._config.locale,
      this._ampmOption(),
      this._config.hours as any,
      this._config.minutes as any,
      this._config.seconds as any
    )
    this._ampm = this._dayPeriod()

    this._element!.replaceChildren()
    EventHandler.off(this._element, EVENT_KEYDOWN)
    this._renderBody()

    EventHandler.off(this._element, EVENT_FOCUSIN)
    EventHandler.on(this._element, EVENT_FOCUSIN, (event: any) => {
      this._updateRovingTabIndex(event.target as HTMLElement)
    })

    this._markSelected(true)
    this._updateRovingTabIndex()
  }

  _parts(): { ariaLabel: string, name: string, options: any[] }[] {
    const parts = [
      { ariaLabel: this._config.ariaSelectHoursLabel, name: 'hours', options: this._partials.listOfHours }
    ]

    if (this._config.minutes) {
      parts.push({ ariaLabel: this._config.ariaSelectMinutesLabel, name: 'minutes', options: this._partials.listOfMinutes })
    }

    if (this._config.seconds) {
      parts.push({ ariaLabel: this._config.ariaSelectSecondsLabel, name: 'seconds', options: this._partials.listOfSeconds })
    }

    if (this._partials.hour12) {
      const [am, pm] = getDayPeriodNames(this._config.locale as string)

      parts.push({
        ariaLabel: this._config.ariaSelectMeridiemLabel,
        name: 'meridiem',
        options: [{ label: am, value: 'am' }, { label: pm, value: 'pm' }]
      })
    }

    const isEmpty = this._config.disabled || (Boolean(this._minDate || this._maxDate) && this._firstAllowedHour() === undefined)

    return parts.map(part => ({
      ...part,
      options: part.options.map((option: any) => ({
        ...option,
        disabled: isEmpty || this._isUnavailable(part.name, option.value) || this._isOutsideLimits(part.name, option.value)
      }))
    }))
  }

  _isOutsideLimits(part: string, value: number | string): boolean {
    if (part === 'meridiem' && (this._minDate || this._maxDate)) {
      return this._firstAllowedHour(value as string) === undefined
    }

    return this._isValueOutsideLimits(part, part === 'hours' ? this._hourOf(value) : value)
  }

  _isValueOutsideLimits(part: string, value: number | string): boolean {
    if ((!this._minDate && !this._maxDate) || (!this._date && (part === 'minutes' || part === 'seconds'))) {
      return false
    }

    const date = new Date((this._config.time as Date | null) ?? constrainDate(getReferenceToday(this._config.referenceYear), this._minDate, this._maxDate))

    if (this._date) {
      date.setHours(this._date.getHours(), this._date.getMinutes(), this._date.getSeconds())
    }

    const offered = (part === 'hours' && this._config.minutes ? this._partials.listOfMinutes : (part === 'minutes' && this._config.seconds ? this._partials.listOfSeconds : []))
      .map((option: any) => option.value)

    return isTimeOutsideLimits(date, part as 'hours' | 'meridiem' | 'minutes' | 'seconds', value, { max: this._maxDate, min: this._minDate }, offered)
  }

  _firstAllowedHour(period?: string): number | undefined {
    return this._partials.listOfHours.flatMap((option: FormattedPartial) => option.hours ?? [])
      .toSorted((a: number, b: number) => a - b)
      .find((hour: number) => (!period || (hour >= 12) === (period === 'pm')) && !this._isValueOutsideLimits('hours', hour))
  }

  _startTime(): Date | null {
    const hour = this._minDate || this._maxDate ? this._firstAllowedHour() : undefined

    if (hour === undefined) {
      return null
    }

    const date = new Date('1970-01-01T00:00:00')
    date.setHours(hour, this._config.minutes ? Number(this._partials.listOfMinutes[0]?.value ?? 0) : 0, this._config.seconds ? Number(this._partials.listOfSeconds[0]?.value ?? 0) : 0)
    return date
  }

  _hourOf(value: number | string): number {
    const hour = Number(value)

    if (!this._partials.hour12) {
      return hour
    }

    const hours = this._partials.listOfHours.find((option: FormattedPartial) => option.value === hour)?.hours ?? []

    return hours.length === 1 ? hours[0] : convert12hTo24h(this._ampm, hour)
  }

  _dayPeriod(): string {
    const hour = this._date?.getHours() ?? this._startTime()?.getHours() ?? this._partials.listOfHours[0]?.hours?.[0] ?? 0

    return hour >= 12 ? 'pm' : 'am'
  }

  _isUnavailable(part: string, value: number | string): boolean {
    if (part !== 'meridiem') {
      return false
    }

    const option = this._date && this._partials.listOfHours.find((item: FormattedPartial) => item.hours?.includes(this._date!.getHours()))

    if (this._date && !option) {
      return false
    }

    const hours: number[] = option ? option.hours ?? [] : this._partials.listOfHours.flatMap((item: FormattedPartial) => item.hours ?? [])

    return !hours.some(hour => (hour >= 12) === (value === 'pm'))
  }

  abstract _renderBody(): void

  abstract _stops(): HTMLElement[]

  _entryStop(list: HTMLElement[]): HTMLElement | null {
    return list[0] ?? null
  }

  abstract _markPart(part: string, value: string): void

  abstract _markDisabled(): void

  _updateRovingTabIndex(preferred?: HTMLElement): void {
    const list = this._stops()

    if (list.length === 0) {
      return
    }

    const active = (preferred && list.includes(preferred) ? preferred : null) ??
      this._entryStop(list) ??
      list[0]

    for (const element of list) {
      element.tabIndex = element === active ? 0 : -1
    }
  }

  _change(part: string, value: any): void {
    const start = this._date ? null : this._startTime()
    const date = new Date(this._date ?? start ?? new Date('1970-01-01T00:00:00'))

    if (part === 'meridiem') {
      const hours = date.getHours()
      this._ampm = value

      if (value === 'am' && hours >= 12) {
        date.setHours(hours - 12)
      }

      if (value === 'pm' && hours < 12) {
        date.setHours(hours + 12)
      }

      const allowed: number[] = this._partials.listOfHours.flatMap((option: FormattedPartial) => option.hours ?? [])
      const first = start ? this._firstAllowedHour(value) : undefined

      if (first !== undefined) {
        date.setHours(first)
      } else if (!allowed.includes(date.getHours())) {
        date.setHours(allowed.find(hour => (hour >= 12) === (value === 'pm')) ?? date.getHours())
      }
    }

    if (part === 'hours') {
      const hour = this._hourOf(value)
      date.setHours(hour)

      if (this._partials.hour12) {
        this._ampm = hour < 12 ? 'am' : 'pm'
      }
    }

    if (part === 'minutes') {
      date.setMinutes(Number.parseInt(value, 10))
    }

    if (part === 'seconds') {
      date.setSeconds(Number.parseInt(value, 10))
    }

    this._date = date
    this._markSelected()
    execute(this._config.onChange, [undefined, date])
  }

  _markSelected(instant = false): void {
    this._markTime()
    this._scrollToSelection(instant)
  }

  _scrollToSelection(_instant = false): void {}

  _markTime(): void {
    const time = this._date
    const selected = {
      hours: getSelectedHour(time, this._config.locale, this._ampmOption()),
      meridiem: time ? this._ampm : '',
      minutes: getSelectedMinutes(time),
      seconds: getSelectedSeconds(time)
    }

    for (const [part, value] of Object.entries(selected)) {
      this._markPart(part, value as string)
    }

    this._markDisabled()
    this._updateRovingTabIndex(
      SelectorEngine.findOne(':focus', this._element as ParentNode) as HTMLElement
    )
  }
}

export default TimeSelection
export type { TimeSelectionConfig }
