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
import {
  convertValue, getDayPeriodNames, getInclusiveMax, getReferenceToday, getTimeEntry, getTimeEntryFromDate, type TimeEntry
} from '../util/date-sections.js'
import {
  convert12hTo24h,
  type FormattedPartial,
  getLocalizedTimePartials,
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
  protected declare _entry: TimeEntry
  protected declare _ampm: string
  protected declare _maxDate: Date | null
  protected declare _minDate: Date | null

  constructor(element?: string | Element | null, config?: Partial<TimeSelectionConfig> | null) {
    super()
    this._element = element as HTMLElement
    this._config = this._getConfig(config) as typeof Default
    this._entry = getTimeEntry([])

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
    this._readTime()
    this._markTime()
  }

  _setEntry(entry: TimeEntry, inPlace: boolean): void {
    this._entry = entry
    this._holdTime(null)

    if (!inPlace) {
      this._scrollToSelection(true)
    }
  }

  _readTime(): void {
    this._date = this._config.time

    if (this._date) {
      this._entry = getTimeEntryFromDate(this._date, this._partials.hour12)
    }

    this._ampm = this._entry.meridiem ?? ((this._firstAllowedHour() ?? 0) < 12 ? 'am' : 'pm')
  }

  _heldHour(): number | null {
    const { hours, meridiem } = this._entry

    if (hours === null) {
      return null
    }

    return this._partials.hour12 && meridiem ? convert12hTo24h(meridiem, hours) : this._hourOf(hours)
  }

  _render(): void {
    this._element!.setAttribute('role', 'group')
    this._element!.setAttribute('aria-label', this._config.ariaLabel as string)

    this._minDate = convertValue(this._config.minDate as Date | string | null, 'datetime', this._config.locale)
    this._maxDate = getInclusiveMax(convertValue(this._config.maxDate as Date | string | null, 'datetime', this._config.locale))
    this._partials = getLocalizedTimePartials(
      this._config.locale,
      this._config.hourCycle === null ? 'auto' : this._config.hourCycle === 'h12',
      this._config.hours as any,
      this._config.minutes as any,
      this._config.seconds as any
    )
    this._readTime()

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

    const isEmpty = this._config.disabled || this._firstAllowedHour() === undefined

    return parts.map(part => ({
      ...part,
      options: part.options.map((option: any) => ({
        ...option,
        disabled: isEmpty || this._isUnavailable(part.name, option.value)
      }))
    }))
  }

  _isValueOutsideLimits(part: string, value: number | string): boolean {
    const hour = part === 'hours' ? 0 : this._heldHour()
    const date = this._limitedDay()

    if (!date || hour === null || (part === 'seconds' && this._entry.minutes === null)) {
      return false
    }

    date.setHours(hour, this._entry.minutes ?? 0, this._entry.seconds ?? 0)

    const offered = (part === 'hours' && this._config.minutes ? this._partials.listOfMinutes : (part === 'minutes' && this._config.seconds ? this._partials.listOfSeconds : []))
      .map((option: any) => option.value)

    return isTimeOutsideLimits(date, part as 'hours' | 'minutes' | 'seconds', Number(value), { max: this._maxDate, min: this._minDate }, offered)
  }

  _limitedDay(): Date | null {
    const { day, isDayStarted } = this._entry

    if ((!this._minDate && !this._maxDate) || (!day && isDayStarted)) {
      return null
    }

    return new Date(day ?? constrainDate(getReferenceToday(this._config.referenceYear), this._minDate, this._maxDate))
  }

  _listedHours(): number[] {
    return this._partials.listOfHours.flatMap((option: FormattedPartial) => option.hours ?? [])
  }

  _firstAllowedHour(period?: string | null): number | undefined {
    return this._listedHours()
      .toSorted((a: number, b: number) => a - b)
      .find((hour: number) => (!period || (hour >= 12) === (period === 'pm')) && !this._isValueOutsideLimits('hours', hour))
  }

  _hourOf(value: number | string): number {
    const hour = Number(value)

    if (!this._partials.hour12) {
      return hour
    }

    const hours = this._partials.listOfHours.find((option: FormattedPartial) => option.value === hour)?.hours ?? []

    return hours.length === 1 ? hours[0] : convert12hTo24h(this._ampm, hour)
  }

  _isUnavailable(part: string, value: number | string): boolean {
    if (part !== 'meridiem') {
      return this._isValueOutsideLimits(part, part === 'hours' ? this._hourOf(value) : value)
    }

    const held = this._heldHour()
    const hours: number[] | undefined = this._partials.listOfHours.find((option: FormattedPartial) => option.hours?.includes(held as number))?.hours

    return this._firstAllowedHour(value as string) === undefined || Boolean(hours?.every(hour => (hour >= 12) !== (value === 'pm')))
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
    const isLimited = Boolean(this._minDate || this._maxDate)

    this._entry = { ...this._entry, [part]: part === 'meridiem' ? value : Number(value) }

    if (part === 'hours') {
      this._entry.meridiem = this._hourOf(value) < 12 ? 'am' : 'pm'
    }

    const { day, isDayStarted, meridiem, minutes, seconds } = this._entry
    const held = this._heldHour()
    const isHeld = held !== null && (part !== 'meridiem' || this._listedHours().includes(held))
    const hour = isHeld ? held : (isLimited || meridiem ? this._firstAllowedHour(meridiem) : 0)
    const firstOf = (options: FormattedPartial[]) => (isLimited ? options[0]?.value ?? 0 : 0) as number
    const date = new Date('1970-01-01T00:00:00')

    date.setHours(hour ?? 0, minutes ?? firstOf(this._partials.listOfMinutes), seconds ?? firstOf(this._partials.listOfSeconds))

    this._date = date
    this._entry = { ...getTimeEntryFromDate(date, this._partials.hour12), day, isDayStarted }
    this._ampm = this._entry.meridiem as string
    this._markSelected()
    execute(this._config.onChange, [undefined, date])
  }

  _markSelected(instant = false): void {
    this._markTime()
    this._scrollToSelection(instant)
  }

  _scrollToSelection(_instant = false): void {}

  _markTime(): void {
    const { hours, meridiem, minutes, seconds } = this._entry

    for (const [part, value] of Object.entries({ hours, meridiem, minutes, seconds })) {
      this._markPart(part, String(value ?? ''))
    }

    this._markDisabled()
    this._updateRovingTabIndex(
      SelectorEngine.findOne(':focus', this._element as ParentNode) as HTMLElement
    )
  }
}

export default TimeSelection
export type { TimeSelectionConfig }
