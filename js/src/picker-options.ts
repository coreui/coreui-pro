/**
 * --------------------------------------------------------------------------
 * CoreUI PRO picker-options.js
 * License (https://coreui.io/pro/license/)
 * --------------------------------------------------------------------------
 */

import type { ValidationState } from './util/form-validation.js'
import { CLEANER_ICON } from './util/icons.js'
import { type SanitizerAllowList, SVGAllowlist } from './util/sanitizer.js'

type PickerConfig = {
  allowList: SanitizerAllowList
  cleaner: boolean
  cleanerIcon: string
  container: Element | boolean | string
  disabled: boolean
  form: string | null
  invalid: boolean
  locale: string
  pickerIcon: string | boolean
  readonly: boolean
  sanitize: boolean
  sanitizeFn: ((unsafeHtml: string) => string) | null
  size: string | null
  valid: boolean
  validationState: ValidationState | null
}

const Default: PickerConfig = {
  allowList: SVGAllowlist,
  cleaner: true,
  cleanerIcon: CLEANER_ICON,
  container: false,
  disabled: false,
  form: null,
  invalid: false,
  locale: navigator.language,
  pickerIcon: true,
  readonly: false,
  sanitize: true,
  sanitizeFn: null,
  size: null,
  valid: false,
  validationState: null
}

const DefaultType: Record<string, string> = {
  allowList: 'object',
  cleaner: 'boolean',
  cleanerIcon: 'string',
  container: '(string|element|boolean)',
  disabled: 'boolean',
  form: '(string|null)',
  invalid: 'boolean',
  locale: 'string',
  pickerIcon: '(string|boolean)',
  readonly: 'boolean',
  sanitize: 'boolean',
  sanitizeFn: '(function|null)',
  size: '(string|null)',
  valid: 'boolean',
  validationState: '(string|null|undefined)'
}

const PickerOptions: { Default: typeof Default, DefaultType: Record<string, string> } = { Default, DefaultType }

export default PickerOptions
export type { PickerConfig }
