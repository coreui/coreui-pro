/**
 * --------------------------------------------------------------------------
 * CoreUI PRO field-options.js
 * License (https://coreui.io/pro/license/)
 * --------------------------------------------------------------------------
 */

import type { ValidationState } from './util/form-validation.js'

type FieldConfig = {
  disabled: boolean
  form: string | null
  name: string | null
  required: boolean
  validationState: ValidationState | null
}

const Default: FieldConfig = {
  disabled: false,
  form: null,
  name: null,
  required: false,
  validationState: null
}

const DefaultType: Record<string, string> = {
  disabled: 'boolean',
  form: '(string|null)',
  name: '(string|null)',
  required: 'boolean',
  validationState: '(string|null|undefined)'
}

const FieldOptions: { Default: typeof Default, DefaultType: Record<string, string> } = { Default, DefaultType }

export default FieldOptions
export type { FieldConfig }
