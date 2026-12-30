/**
 * --------------------------------------------------------------------------
 * CoreUI PRO date-field.js
 * License (https://coreui.io/pro/license/)
 * --------------------------------------------------------------------------
 */

import type { DisabledDate } from './util/calendar.js'
import type { SectionFormat } from './util/date-sections.js'
import type { ValidationState } from './util/form-validation.js'

type DateFieldConfig = {
  ariaDayLabel: string
  ariaHourLabel: string
  ariaMeridiemLabel: string
  ariaMinuteLabel: string
  ariaMonthLabel: string
  ariaQuarterLabel: string
  ariaSecondLabel: string
  ariaWeekLabel: string
  ariaYearLabel: string
  autofocus: boolean
  dayPlaceholder: string | null
  disabled: boolean
  disabledDateMessage: string
  disabledDates: DisabledDate | DisabledDate[] | null
  form: string | null
  format: SectionFormat
  hourPlaceholder: string | null
  inputDateParse: ((value: string) => Date | null) | null
  invalidDateMessage: string
  meridiemPlaceholder: string | null
  minutePlaceholder: string | null
  monthNames: string[] | null
  monthPlaceholder: string | null
  quarterPlaceholder: string | null
  readonly: boolean
  referenceYear: number | null
  required: boolean
  secondPlaceholder: string | null
  seconds: boolean
  validationState: ValidationState | null
  weekPlaceholder: string | null
  yearPlaceholder: string | null
}

const Default: DateFieldConfig = {
  ariaDayLabel: 'Day',
  ariaHourLabel: 'Hour',
  ariaMeridiemLabel: 'AM/PM',
  ariaMinuteLabel: 'Minute',
  ariaMonthLabel: 'Month',
  ariaQuarterLabel: 'Quarter',
  ariaSecondLabel: 'Second',
  ariaWeekLabel: 'Week',
  ariaYearLabel: 'Year',
  autofocus: false,
  dayPlaceholder: null,
  disabled: false,
  disabledDateMessage: 'This date is not available.',
  disabledDates: null,
  form: null,
  format: null,
  hourPlaceholder: null,
  inputDateParse: null,
  invalidDateMessage: 'This date does not exist.',
  meridiemPlaceholder: null,
  minutePlaceholder: null,
  monthNames: null,
  monthPlaceholder: null,
  quarterPlaceholder: null,
  readonly: false,
  referenceYear: null,
  required: false,
  secondPlaceholder: null,
  seconds: false,
  validationState: null,
  weekPlaceholder: null,
  yearPlaceholder: null
}

const DefaultType: Record<string, string> = {
  ariaDayLabel: 'string',
  ariaHourLabel: 'string',
  ariaMeridiemLabel: 'string',
  ariaMinuteLabel: 'string',
  ariaMonthLabel: 'string',
  ariaQuarterLabel: 'string',
  ariaSecondLabel: 'string',
  ariaWeekLabel: 'string',
  ariaYearLabel: 'string',
  autofocus: 'boolean',
  dayPlaceholder: '(string|null)',
  disabled: 'boolean',
  disabledDateMessage: 'string',
  disabledDates: '(array|date|function|null)',
  form: '(string|null)',
  format: '(function|string|null)',
  hourPlaceholder: '(string|null)',
  inputDateParse: '(function|null)',
  invalidDateMessage: 'string',
  meridiemPlaceholder: '(string|null)',
  minutePlaceholder: '(string|null)',
  monthNames: '(array|null)',
  monthPlaceholder: '(string|null)',
  quarterPlaceholder: '(string|null)',
  readonly: 'boolean',
  referenceYear: '(number|null)',
  required: 'boolean',
  secondPlaceholder: '(string|null)',
  seconds: 'boolean',
  validationState: '(string|null|undefined)',
  weekPlaceholder: '(string|null)',
  yearPlaceholder: '(string|null)'
}

const DateField: { Default: DateFieldConfig, DefaultType: Record<string, string> } = { Default, DefaultType }

export default DateField
export type { DateFieldConfig }
