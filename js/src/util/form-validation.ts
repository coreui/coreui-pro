import { getText, SELECTOR_HIDDEN } from './accessible-name.js'
import { announce } from './announce.js'
import { rootActiveElement } from './focus.js'
import { getUID, splitIds, writeOwnIds } from './index.js'

export { joinIds, splitIds, writeOwnIds } from './index.js'

export type ValidationMark = {
  ariaInvalid: boolean
  classes: string[]
  describedBy: string[]
}

export type ValidationMarks = WeakMap<Element, ValidationMark>

export type ValidationState = 'invalid' | 'valid' | (string & {})

export type UserValidity = {
  read: () => ValidationState | undefined
  stop: () => void
}

export type ValueField = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

export type ValueFieldOptions = {
  disabled: boolean
  name?: string | null
  readOnly?: boolean
  required: boolean
}

type FormControl = HTMLElement & {
  form: HTMLFormElement | null
  name: string
  setCustomValidity: (message: string) => void
  type: string
  validationMessage: string
  validity: ValidityState
  willValidate: boolean
}

const ATTRIBUTE_INVALID_FEEDBACK = 'data-coreui-invalid-feedback'
const CLASS_NAME_IS_INVALID = 'is-invalid'
const CLASS_NAME_IS_VALID = 'is-valid'
const CLASS_PREFIX_STATE = 'is-'
const SELECTOR_ARIA_HIDDEN = '[aria-hidden="true"]'
const SELECTOR_AUTOCOMPLETE = '.autocomplete'
const SELECTOR_CHIP_INPUT = '.chip-input, .chip-filter'
const SELECTOR_CHOICE = '[type="checkbox"], [type="radio"]'
const SELECTOR_COMBOBOX_SELECT = '.combobox-select'
const SELECTOR_COMBOBOX_TOGGLE = '.combobox-toggle'
const SELECTOR_CONTROL = 'input, select, textarea'
const SELECTOR_DATE_TIME = '.form-date-time'
const SELECTOR_FIELD = '.form-field'
const SELECTOR_FIELD_CONTROL = '.check, .radio, .switch'
const SELECTOR_FLOATING = '.form-floating'
const SELECTOR_FLOATING_CONTROL = '.form-floating > .form-control, .form-floating > .form-select'
const SELECTOR_FORM_VALIDATE_VALID = '[data-coreui-validate~="valid"]'
const SELECTOR_FRAME = '.form-control-group'
const SELECTOR_INPUT_GROUP = '.input-group'
const SELECTOR_INPUT_GROUP_CONTROL = '.form-control, .form-select'
const SELECTOR_INVALID_FEEDBACK = '.invalid-feedback, .invalid-tooltip'
const SELECTOR_OTP = '.otp'
const SELECTOR_POPUP = '.popup'
const SELECTOR_RANGE = '.form-range'
const SELECTOR_RANGE_INPUT = '.form-range-input'
const SELECTOR_RATING = '.rating'
const SELECTOR_USER_INVALID = '[data-coreui-validate] :user-invalid'
const SELECTOR_USER_VALID = '[data-coreui-validate~="valid"] :user-valid'
const SELECTOR_VALIDATE = '[data-coreui-validate]'

const ownedControls = new WeakMap<Element, number>()

const validationReaders = new WeakMap<Element, Set<() => void>>()

const armedValueFields = new WeakMap<ValueField, () => void>()

const validatedForms = new WeakMap<HTMLFormElement, Set<ValidationMarks>>()

const writtenSelections = new WeakMap<HTMLSelectElement, string>()

/**
 * Creates the record of what the marking functions added to one control.
 *
 * @returns A record with nothing added yet
 */
const createMark = (): ValidationMark => ({ ariaInvalid: false, classes: [], describedBy: [] })

/**
 * Tells whether an element is a form control the browser validates: an input, select, textarea or
 * form-associated custom element that takes part in constraint validation, buttons excluded.
 *
 * @param control - The element to check
 * @returns `true` when the element has `willValidate` and is not a button
 */
const isValidatable = (control: Element | null): control is FormControl =>
  (control as FormControl | null)?.willValidate === true && !['button', 'image', 'reset', 'submit'].includes((control as FormControl).type)

/**
 * Tells whether an element is, or holds, a form control other than the given one or the radios and
 * checkboxes that share its name, that is where the next field starts.
 *
 * @param element - The element to check
 * @param control - The control whose feedback is searched
 * @returns `true` when the element belongs to another field
 */
const startsAnotherField = (element: Element, control: FormControl): boolean =>
  [element, ...element.querySelectorAll(SELECTOR_CONTROL)].some(other =>
    isValidatable(other) && other !== control && !(control.name && other.name === control.name && other.matches(SELECTOR_CHOICE)))

/**
 * Tells whether an element is an invalid feedback the page has not hidden with `hidden` or
 * `aria-hidden="true"`.
 *
 * @param element - The element to check
 * @returns `true` when the element is a feedback a screen reader may read
 */
const isShownFeedback = (element: Element): boolean =>
  element.matches(SELECTOR_INVALID_FEEDBACK) && !element.matches(SELECTOR_HIDDEN)

/**
 * Collects the invalid feedback elements among the siblings that follow an element, up to the
 * sibling where the next field starts, leaving out the ones the page hid. A `.popup` a component
 * laid after its anchor is passed over, since its controls belong to that component.
 *
 * @param element - The element whose following siblings are searched
 * @param control - The control whose feedback is searched
 * @returns The `.invalid-feedback` and `.invalid-tooltip` siblings after it
 */
const getFollowingFeedback = (element: Element, control: FormControl): Element[] => {
  const feedback: Element[] = []

  for (let sibling = element.nextElementSibling; sibling && (sibling.matches(SELECTOR_POPUP) || !startsAnotherField(sibling, control)); sibling = sibling.nextElementSibling) {
    if (isShownFeedback(sibling)) {
      feedback.push(sibling)
    }
  }

  return feedback
}

/**
 * Finds the element that stands for a control in the layout: the `.form-date-time` field for the
 * value field laid over it, the `.otp` container for its field under the drawn slots, the
 * `.chip-input` for its value field and its text field, the `.autocomplete` for the text field it
 * builds, the `.rating` for its radios, and the `.combobox-toggle` for the `.combobox-select` right
 * after it, which the messages follow, otherwise the control itself.
 *
 * @param control - The control
 * @returns The element the layout places the control's messages around
 */
const getLayoutElement = (control: FormControl): Element => {
  const previous = control.previousElementSibling

  return control.closest(`${SELECTOR_AUTOCOMPLETE}, ${SELECTOR_CHIP_INPUT}, ${SELECTOR_DATE_TIME}, ${SELECTOR_OTP}, ${SELECTOR_RATING}`) ??
    (control.matches(SELECTOR_COMBOBOX_SELECT) && previous?.matches(SELECTOR_COMBOBOX_TOGGLE) ? previous : control)
}

/**
 * Finds the `.form-control-group` a control sits in directly, or through a `.form-floating`, which
 * is how deep the frame answers for the state of what it holds.
 *
 * @param control - The control
 * @returns The frame, or `null` when the control is not in one at that depth
 */
const getFrame = (control: Element): Element | null => {
  const parent = control.parentElement
  const holder = parent?.matches(SELECTOR_FLOATING) ? parent.parentElement : parent

  return holder?.matches(SELECTOR_FRAME) ? holder : null
}

/**
 * Collects the elements around an element, up to its form, that carry `.is-invalid`, whose
 * following messages the stylesheet shows.
 *
 * @param element - The element
 * @returns The marked elements, innermost first
 */
const getMarkedAncestors = (element: Element): Element[] => {
  const ancestors: Element[] = []

  for (let ancestor = element.parentElement; ancestor && ancestor.tagName !== 'FORM'; ancestor = ancestor.parentElement) {
    if (ancestor.classList.contains(CLASS_NAME_IS_INVALID)) {
      ancestors.push(ancestor)
    }
  }

  return ancestors
}

/**
 * Tells whether the stylesheet shows the messages of a `.form-field` for a control: one around a
 * check, a radio or a switch, or around the frame of the control or the frame the control is, or
 * around the input group of a `.form-control` or `.form-select`.
 *
 * @param control - The control
 * @param field - A `.form-field` around the control
 * @returns `true` when the field shows its messages for the control
 */
const reachesField = (control: Element, field: Element): boolean => {
  const inputGroup = control.matches(SELECTOR_INPUT_GROUP_CONTROL) ? control.closest(SELECTOR_INPUT_GROUP) : null
  const frame = control.matches(SELECTOR_FRAME) ? control : getFrame(control)

  return control.matches(SELECTOR_FIELD_CONTROL) ||
    [frame, inputGroup].some(group => group && group !== field && field.contains(group))
}

/**
 * Collects the invalid feedback the stylesheet shows for one control: the `.invalid-feedback` and
 * `.invalid-tooltip` after it, after its frame, after the `.form-range` of a `.form-range-input`,
 * after the `.form-floating` a `.form-control` or `.form-select` sits in directly, outside a frame
 * or an input group, or after an element around it marked `.is-invalid`, up to where the next field
 * starts, and in each `.form-field` around it that shows its messages for the control, those that
 * sit in a field around the control. A field grouping several also shows the messages of the fields
 * inside it; those belong to other controls and are left out, and so are the messages the page hid.
 *
 * @param control - The control
 * @returns The feedback elements, in document order per rule
 */
const getStructuralFeedback = (control: FormControl): Element[] => {
  const element = getLayoutElement(control)
  const anchor = getFrame(element) ?? (element.matches(SELECTOR_RANGE_INPUT) ? element.closest(SELECTOR_RANGE) : null) ?? (element.matches(SELECTOR_FLOATING_CONTROL) && !element.closest(SELECTOR_INPUT_GROUP) ? element.parentElement : null)
  const fieldFeedback: Element[] = []

  for (let field = element.closest(SELECTOR_FIELD); field; field = field.parentElement?.closest(SELECTOR_FIELD) ?? null) {
    if (reachesField(element, field)) {
      fieldFeedback.push(...[...field.querySelectorAll(SELECTOR_INVALID_FEEDBACK)].filter(feedback => isShownFeedback(feedback) && feedback.closest(SELECTOR_FIELD)?.contains(element)))
    }
  }

  return [
    ...getFollowingFeedback(element, control),
    ...(anchor ? getFollowingFeedback(anchor, control) : []),
    ...getMarkedAncestors(element).flatMap(ancestor => getFollowingFeedback(ancestor, control)),
    ...fieldFeedback
  ]
}

/**
 * Finds the invalid feedback of a control: the elements named in `data-coreui-invalid-feedback`,
 * or else the ones the stylesheet shows when the control is invalid, for a radio or checkbox those
 * of every choice that shares its name. The value field of a `.form-date-time` takes both from the
 * field, the field of an `.otp`, a control of a `.chip-input` or a `.rating` from the group, and the value
 * field of a combobox from its toggle. A found element without an id gets one.
 *
 * @param control - The control
 * @returns The ids of its invalid feedback, without duplicates
 */
export const getFeedbackIds = (control: FormControl): string[] => {
  const named = splitIds(getLayoutElement(control).getAttribute(ATTRIBUTE_INVALID_FEEDBACK))

  if (named.length > 0) {
    return [...new Set(named)]
  }

  const form = control.closest('form')
  const members = control.name && control.matches(SELECTOR_CHOICE) && form ?
    [...form.elements].filter(other => isValidatable(other) && other.name === control.name && other.matches(SELECTOR_CHOICE)) as FormControl[] :
    [control]
  const feedback = new Set(members.flatMap(member => getStructuralFeedback(member)))

  return [...feedback].map(element => {
    element.id ||= getUID('invalid-feedback-')
    return element.id
  })
}

/**
 * Marks a control invalid for assistive technologies: sets `aria-invalid` unless the page has, and
 * adds the ids of its invalid feedback to `aria-describedby`. Ids it added earlier that are no
 * longer feedback of the control are taken out, and ids a re-render dropped are put back.
 *
 * @param control - The invalid control
 * @param marks - What the marking functions added, per control
 */
const markControl = (control: FormControl, marks: ValidationMarks): void => {
  const mark = marks.get(control) ?? createMark()

  if (control.getAttribute('aria-invalid') !== 'true') {
    control.setAttribute('aria-invalid', 'true')
    mark.ariaInvalid = true
  }

  mark.describedBy = writeOwnIds(control, 'aria-describedby', getFeedbackIds(control), mark.describedBy)
  marks.set(control, mark)
}

/**
 * Removes the `aria-invalid` and the `aria-describedby` ids the marking added to a control, and
 * nothing the page set itself.
 *
 * @param control - The control
 * @param marks - What the marking functions added, per control
 */
const unmarkControl = (control: Element, marks: ValidationMarks): void => {
  const mark = marks.get(control)

  if (!mark) {
    return
  }

  if (mark.ariaInvalid) {
    control.removeAttribute('aria-invalid')
  }

  mark.describedBy = writeOwnIds(control, 'aria-describedby', [], mark.describedBy)
  mark.ariaInvalid = false
}

/**
 * Puts state classes on a control and records the ones it adds. A `.is-invalid` or `.is-valid` the
 * page or a component set stays, and while one is there the classes the marking added come off, so
 * the page decides what the control shows. Next to another state class (`is-*`) the page set the
 * marking adds no `.is-valid`, so that state shows unless the value is invalid.
 *
 * @param control - The control
 * @param mark - What the marking functions added to the control
 * @param classes - The state classes the control should carry
 */
const setStateClasses = (control: Element, mark: ValidationMark, classes: string[]): void => {
  const given = [...control.classList].filter(name => name.startsWith(CLASS_PREFIX_STATE) && !mark.classes.includes(name))
  let owned = classes

  if (given.includes(CLASS_NAME_IS_INVALID) || given.includes(CLASS_NAME_IS_VALID)) {
    owned = []
  } else if (given.length > 0) {
    owned = classes.filter(name => name !== CLASS_NAME_IS_VALID)
  }

  for (const name of mark.classes.filter(name => !owned.includes(name))) {
    control.classList.remove(name)
  }

  control.classList.add(...owned)
  mark.classes = owned
}

/**
 * Updates one control of a validated form: puts `.is-invalid` on it, or `.is-valid` when the form
 * has `data-coreui-validate="valid"`, unless the page set a state class itself, then marks or
 * unmarks it. A control the functions styled that stopped taking part in validation, for example by
 * being disabled, or that a component took over, loses what they added.
 *
 * @param control - The control
 * @param form - The form it belongs to
 * @param marks - What the marking functions added, per control
 */
const updateControlValidationState = (control: Element, form: HTMLFormElement, marks: ValidationMarks): void => {
  if (!isValidatable(control) || ownedControls.get(control)) {
    const mark = marks.get(control)

    if (mark) {
      setStateClasses(control, mark, [])
      unmarkControl(control, marks)
      marks.delete(control)
    }

    return
  }

  const mark = marks.get(control) ?? createMark()
  const isValid = control.validity.valid

  marks.set(control, mark)
  setStateClasses(control, mark, isValid ? (form.matches(SELECTOR_FORM_VALIDATE_VALID) ? [CLASS_NAME_IS_VALID] : []) : [CLASS_NAME_IS_INVALID])

  if (isValid) {
    unmarkControl(control, marks)
  } else {
    markControl(control, marks)
  }
}

/**
 * Records that an owner shows the validation state of a form, until `clearValidationState()` with
 * the same marks.
 *
 * @param form - The form
 * @param marks - The marks of the owner
 */
const trackValidatedForm = (form: HTMLFormElement, marks: ValidationMarks): void => {
  validatedForms.set(form, (validatedForms.get(form) ?? new Set()).add(marks))
}

/**
 * Calls the readers `followFormValidation()` registered for the controls of a form.
 *
 * @param form - The form
 */
const notifyValidationReaders = (form: HTMLFormElement): void => {
  for (const control of form.elements) {
    for (const read of validationReaders.get(control) ?? []) {
      read()
    }
  }
}

/**
 * Shows the validation state of every control of a form: `.is-invalid` and `aria-invalid` on the
 * invalid ones, with their invalid feedback added to `aria-describedby`, and `.is-valid` on the
 * valid ones when the form has `data-coreui-validate="valid"`. The controls a component took over
 * with `ownValidationState()` are left to it, which shows the errors a validation reports for them
 * from then on, see `getUserValidity()`. Call it again whenever the form changes to keep the state
 * current.
 *
 * @param form - The form to show the state of
 * @param marks - What the marking functions added, per control; keep one map per owner
 */
export const updateValidationState = (form: HTMLFormElement, marks: ValidationMarks): void => {
  trackValidatedForm(form, marks)

  for (const control of form.elements) {
    updateControlValidationState(control, form, marks)
  }

  notifyValidationReaders(form)
}

/**
 * Clears the validation state of a form: removes the `.is-invalid` and `.is-valid` classes, the
 * `aria-invalid` and the `aria-describedby` ids the marking added, and nothing the page set.
 *
 * @param form - The form to clear
 * @param marks - What the marking functions added, per control
 */
export const clearValidationState = (form: HTMLFormElement, marks: ValidationMarks): void => {
  validatedForms.get(form)?.delete(marks)

  for (const control of form.elements) {
    const mark = marks.get(control)

    if (mark) {
      setStateClasses(control, mark, [])
    }

    unmarkControl(control, marks)
    marks.delete(control)
  }

  notifyValidationReaders(form)
}

/**
 * Calls a function on every `input` and `change` event of a form: from a control inside it, heard
 * on the form, and from a control the `form` attribute ties to it from outside, which the event does
 * not reach the form from, heard on the document or on the shadow root the form sits in.
 *
 * @param form - The form
 * @param onInput - Called with the event
 * @returns A function that stops listening
 */
export const followFormInput = (form: HTMLFormElement, onInput: (event: Event) => void): (() => void) => {
  const root = form.getRootNode()
  const handleOutsideInput = (event: Event) => {
    const target = event.target as FormControl

    if (target.form === form && !form.contains(target)) {
      onInput(event)
    }
  }

  const listen = (method: 'addEventListener' | 'removeEventListener') => {
    for (const type of ['input', 'change']) {
      form[method](type, onInput)
      root[method](type, handleOutsideInput)
    }
  }

  listen('addEventListener')

  return () => listen('removeEventListener')
}

/**
 * Reads the element that has focus in the tree a form sits in, or in the document when focus is
 * outside that tree.
 *
 * @param form - The form
 * @returns The focused element, or `null`
 */
const getFocusedElement = (form: HTMLFormElement): HTMLElement | null =>
  (rootActiveElement(form) ?? form.ownerDocument.activeElement) as HTMLElement | null

/**
 * Focuses a control and tells whether focus moved while doing so, to the control or to an element
 * the control handed focus to.
 *
 * @param control - The control to focus
 * @returns `true` when a `focusin` happened during the call
 */
const moveFocusTo = (control: HTMLElement): boolean => {
  let moved = false
  const handleFocusIn = () => {
    moved = true
  }

  control.ownerDocument.addEventListener('focusin', handleFocusIn, true)
  control.focus()
  control.ownerDocument.removeEventListener('focusin', handleFocusIn, true)

  return moved
}

/**
 * Reads the text of the invalid feedback of a control: of the elements `getFeedbackIds()` finds,
 * else of the `.invalid-feedback` its `aria-describedby` points to.
 *
 * @param control - The control
 * @returns The text, or an empty string when the control has no invalid feedback
 */
export const getFeedbackText = (control: FormControl): string => {
  const root = control.getRootNode() as Document | ShadowRoot | Element
  const getById = (id: string) => 'getElementById' in root ? root.getElementById(id) : root.querySelector(`#${CSS.escape(id)}`)
  const feedbackIds = getFeedbackIds(control)
  const ids = feedbackIds.length > 0 ?
    feedbackIds :
    splitIds(control.getAttribute('aria-describedby')).filter(id => getById(id)?.matches(SELECTOR_INVALID_FEEDBACK))

  return ids
    .map(id => getText(getById(id)))
    .filter(Boolean)
    .join(' ')
}

/**
 * Announces the validation message of a control through the live regions of the page: the text of
 * its invalid feedback, else the browser's validation message. The text is read in the next task,
 * after a framework has rendered a message set while the step was validated.
 *
 * @param control - The invalid control
 */
const announceInvalid = (control: FormControl): void => {
  setTimeout(() => {
    const message = getFeedbackText(control) || control.validationMessage

    if (message) {
      announce(message, { context: control })
    }
  })
}

/**
 * Moves focus to the first invalid control of a form that can take it and is not hidden from
 * assistive technologies, as the browser does for a form without `novalidate`. A control that hands
 * focus on, such as a native select behind a custom one, counts as focused wherever focus lands,
 * even back where it was; focus that ends on the body does not. When focus was already on the first
 * invalid control, or no control can take focus, its message is announced instead, and focus goes
 * back where it was.
 *
 * @param form - The form that failed validation
 */
export const focusFirstInvalidControl = (form: HTMLFormElement): void => {
  const previous = getFocusedElement(form)
  const invalidControls = [...form.elements].filter(control => isValidatable(control) && !control.validity.valid) as FormControl[]

  for (const control of invalidControls) {
    const moved = moveFocusTo(control)
    const focused = getFocusedElement(form)

    if (focused && focused !== form.ownerDocument.body && !focused.closest(SELECTOR_ARIA_HIDDEN) && (focused === control || moved)) {
      if (focused === previous) {
        announceInvalid(control)
      }

      return
    }
  }

  if (getFocusedElement(form) !== previous) {
    previous?.focus()
  }

  if (getFocusedElement(form) !== previous) {
    getFocusedElement(form)?.blur()
  }

  if (invalidControls.length > 0) {
    announceInvalid(invalidControls[0])
  }
}

/**
 * Reads whether a form is valid the way `checkValidity()` answers, without firing `invalid` events.
 *
 * @param form - The form to read
 * @returns Whether every control that takes part in validation is valid
 */
export const isFormValid = (form: HTMLFormElement): boolean =>
  [...form.elements].every(control => (control as FormControl).willValidate !== true || (control as FormControl).validity.valid)

/**
 * Validates a form the way a submit does. The hook learns whether every control is valid; unless it
 * takes the result over, every control shows its state, and when one is invalid focus moves to the
 * first that can take it, unless the hook moved focus itself. Validity is read again after the hook,
 * so a custom validity the hook set counts, and only then does `checkValidity()` fire the `invalid`
 * events.
 *
 * @param form - The form to validate
 * @param marks - What the marking functions added, per control; keep one map per owner
 * @param onValidate - Called with the validity before anything is shown; returns `true` to take the
 * result over
 * @param deferFocus - Leaves moving focus to the returned `focus()`, for a component that has to
 * draw the state before focus reaches it
 * @returns Whether the result was shown, whether the form is valid, and `focus()`, which moves focus
 * to the first invalid control unless focus moved since the validation; focus that fell to the body
 * because its element was removed counts as not moved
 */
export const validateForm = (
  form: HTMLFormElement,
  marks: ValidationMarks,
  onValidate?: (isValid: boolean) => boolean,
  deferFocus = false
): { focus: () => void, handled: boolean, isValid: boolean } => {
  const focusedElement = getFocusedElement(form)
  const isValid = isFormValid(form)

  if (onValidate?.(isValid)) {
    notifyValidationReaders(form)
    return { focus() {}, handled: false, isValid }
  }

  trackValidatedForm(form, marks)

  const isValidAfterHook = form.checkValidity()
  const focus = () => {
    const focused = getFocusedElement(form)
    const lost = focusedElement !== null && !focusedElement.isConnected && (!focused || focused === form.ownerDocument.body)

    if (!isValidAfterHook && (focused === focusedElement || lost)) {
      focusFirstInvalidControl(form)
    }
  }

  updateValidationState(form, marks)

  if (!deferFocus) {
    focus()
  }

  return { focus, handled: true, isValid: isValidAfterHook }
}

/**
 * Reads the state an owner that shows the validation of a form, see `updateValidationState()`, shows
 * for one of its controls: `'invalid'` for an invalid value, `'valid'` for a valid one when the form
 * has `data-coreui-validate="valid"`, none for a control left out of validation or a form no owner
 * validates. The form is the one the control belongs to, also through the `form` attribute.
 *
 * @param control - The control
 * @returns The state, or `undefined`
 */
export const getFormValidationState = (control: Element): ValidationState | undefined => {
  const { form } = control as FormControl

  if (!form || !validatedForms.get(form)?.size || !isValidatable(control)) {
    return undefined
  }

  if (!control.validity.valid) {
    return 'invalid'
  }

  return form.matches(SELECTOR_FORM_VALIDATE_VALID) ? 'valid' : undefined
}

/**
 * Calls a function after an owner shows or clears the validation state of the form a control
 * belongs to, or leaves a validation to the page, so a component that took the control over with
 * `ownValidationState()` reads its state again, see `getFormValidationState()`.
 *
 * @param control - The control
 * @param onValidation - Called after every such change
 * @returns A function that stops calling it
 */
export const followFormValidation = (control: Element, onValidation: () => void): (() => void) => {
  const readers = validationReaders.get(control) ?? new Set()

  readers.add(onValidation)
  validationReaders.set(control, readers)

  return () => {
    readers.delete(onValidation)
  }
}

/**
 * Resolves the validation state a component was given: `validationState` when it is set to a
 * state, else `'invalid'` for the `invalid` alias and `'valid'` for the `valid` alias, `invalid`
 * first. An empty string counts as not set.
 *
 * @param validationState - `'valid'`, `'invalid'` or a state of the `$validation-states` map
 * @param valid - The alias for `'valid'`
 * @param invalid - The alias for `'invalid'`
 * @returns The state, or `undefined` when none is set
 */
export const getValidationState = (validationState?: ValidationState | null, valid?: boolean, invalid?: boolean): ValidationState | undefined =>
  validationState || (invalid ? 'invalid' : (valid ? 'valid' : undefined))

/**
 * Tells whether the errors a validation reports for a control are shown where it sits, as they are
 * for a native control there: in a form inside a `data-coreui-validate` element, in a form whose
 * state `validateForm()` or `updateValidationState()` shows until `clearValidationState()`, and
 * outside any form, where only the page validates the control. In any other form the browser's
 * message and the focus are all a native control gets. Read when called, so an attribute the page
 * adds or removes counts from the next call.
 *
 * @param control - The control
 * @returns `true` when a reported error is shown
 */
const showsReportedError = (control: Element): boolean => {
  const { form } = control as FormControl

  return !form || form.closest(SELECTOR_VALIDATE) !== null || Boolean(validatedForms.get(form)?.size)
}

/**
 * Reads the state the form shows for a control: `'invalid'` while it matches `:user-invalid` in a
 * `data-coreui-validate` form, or while its value is invalid after a validation reported it where
 * reported errors are shown, see `showsReportedError()`; `'valid'` while it matches `:user-valid`
 * in a `data-coreui-validate="valid"` form. A control the browser leaves out of validation, being
 * disabled, in a disabled fieldset or read-only, shows no reported error, as it matches neither
 * pseudo-class; the report is kept for the time it takes part again.
 *
 * @param control - The control
 * @param reported - Whether a validation reported the control, that is fired `invalid` on it
 * @param shown - Whether a reported error is shown for the control; `showsReportedError()` decides
 * when omitted
 * @returns The state, or `undefined` when the form shows none
 */
export const getUserValidity = (control: Element, reported = false, shown?: boolean): ValidationState | undefined => {
  const reportedInvalid = reported && (control as FormControl).willValidate && !(control as FormControl).validity.valid && (shown ?? showsReportedError(control))

  if (reportedInvalid || control.matches(SELECTOR_USER_INVALID)) {
    return 'invalid'
  }

  return control.matches(SELECTOR_USER_VALID) ? 'valid' : undefined
}

/**
 * Reads the value of a control as one string, for a select the values it has selected.
 *
 * @param control - The control
 * @returns The value
 */
const readControlValue = (control: Element): string => (control instanceof HTMLSelectElement ?
  JSON.stringify(Array.from(control.selectedOptions, option => option.value)) :
  (control as HTMLInputElement).value)

/**
 * Follows the state a form shows for the control a component carries its value in, as
 * `getUserValidity()` reads it. The control counts as reported from the first time a validation
 * reports it, that is `checkValidity()`, `reportValidity()` or a submit fires `invalid` on it. A
 * native reset of the form the control belongs to forgets the report in the next task, unless a
 * listener cancelled the reset or a validation reported the control again before that task; of
 * several resets of the form in one task, the last decides. A reported error shown in a form without
 * `data-coreui-validate` stays for the value it was shown for, also after the owner that showed it
 * cleared the state of the form. The control is followed wherever it sits, also outside the `<form>`
 * it names with `form` and inside a shadow root, and a reset reaches it even when a listener stops
 * its propagation.
 *
 * @param control - The control that carries the value
 * @param onUpdate - Called with the state after every event that may change it
 * @returns `read()` for the current state and `stop()` to remove the listeners
 */
export const followUserValidity = (
  control: FormControl,
  onUpdate: (state: ValidationState | undefined) => void
): UserValidity => {
  const root = control.getRootNode()
  const formRoot = root instanceof ShadowRoot ? root : control.ownerDocument
  let reported = false
  let reportedSinceReset = false
  let resetTimeout: ReturnType<typeof setTimeout> | undefined
  let shownValue: string | null = null
  const read = () => {
    const value = readControlValue(control)
    const isShown = reported && (value === shownValue || showsReportedError(control))

    shownValue = isShown && !control.validity.valid && !control.form?.closest(SELECTOR_VALIDATE) ? value : null

    return getUserValidity(control, reported, isShown)
  }

  const update = () => onUpdate(read())
  const handleInvalid = () => {
    reported = true
    reportedSinceReset = true
    update()
  }

  const listen = (method: 'addEventListener' | 'removeEventListener') => {
    for (const type of ['change', 'focusout', 'input']) {
      control[method](type, update)
    }

    control[method]('invalid', handleInvalid)
  }

  const handleFormEvent = (event: Event) => {
    if (event.target !== control.form) {
      return
    }

    if (event.type === 'submit') {
      update()
      return
    }

    clearTimeout(resetTimeout)
    reportedSinceReset = false
    resetTimeout = setTimeout(() => {
      if (!event.defaultPrevented) {
        reported = reportedSinceReset
      }

      update()
    })
  }

  listen('addEventListener')

  formRoot.addEventListener('reset', handleFormEvent, true)
  formRoot.addEventListener('submit', handleFormEvent)

  return {
    read,
    stop() {
      clearTimeout(resetTimeout)
      listen('removeEventListener')
      formRoot.removeEventListener('reset', handleFormEvent, true)
      formRoot.removeEventListener('submit', handleFormEvent)
    }
  }
}

/**
 * Follows the user validity of a list of controls after a build or a rebuild: a control already
 * followed keeps its follower, a new control gets one, and the follower of a control that is gone
 * stops.
 *
 * @param controls - The controls of the build
 * @param followers - The followers of the previous build, with their controls as keys
 * @param onUpdate - Called by a new follower when the state of its control may have changed
 * @returns The followers of the build, in its order
 */
export const followUserValidities = <T extends FormControl>(
  controls: T[],
  followers: Map<T, UserValidity>,
  onUpdate: () => void
): Map<T, UserValidity> => {
  const next = new Map(controls.map(control => [control, followers.get(control) ?? followUserValidity(control, onUpdate)]))

  for (const [control, follower] of followers) {
    if (!next.has(control)) {
      follower.stop()
    }
  }

  return next
}

/**
 * Hands the validation state of form controls to the component that draws them: `updateValidationState()`
 * leaves their classes and ARIA to it, while validation and focus still go through them. A control
 * two components took over, such as a field component inside another component, stays taken over
 * until both hand it back.
 *
 * @param controls - The controls the component shows the state of, such as the value it carries in
 * a hidden control and its own inputs
 * @returns A function that hands them back
 */
export const ownValidationState = (...controls: Element[]): (() => void) => {
  for (const control of controls) {
    ownedControls.set(control, (ownedControls.get(control) ?? 0) + 1)
  }

  let owned = true

  return () => {
    for (const control of owned ? controls : []) {
      ownedControls.set(control, ownedControls.get(control)! - 1)
    }

    owned = false
  }
}

/**
 * Closes the browser's validation message of a value field armed by `armValueFieldBubble`.
 * Firefox starts listening for `blur` only after the `focus()` that shows the message returns, by
 * which time the field has handed its focus on, so the field receives the event here. Does nothing
 * for a field that is not armed.
 *
 * @param field - The value field
 */
export const closeValueFieldBubble = (field: ValueField | null | undefined): void => {
  armedValueFields.get(field as ValueField)?.()
}

/**
 * Arms a value field that has just handed its focus on: when the focus leaves the host, the
 * browser's validation message closes. A field already armed stays as it is.
 *
 * @param field - The value field
 * @param host - The element the focus has to leave
 */
export const armValueFieldBubble = (field: ValueField, host: Element): void => {
  if (armedValueFields.has(field)) {
    return
  }

  const close = () => {
    host.removeEventListener('focusout', handleFocusOut)
    armedValueFields.delete(field)
    field.dispatchEvent(new Event('blur'))
  }

  const handleFocusOut = (event: Event) => {
    if (!host.contains((event as FocusEvent).relatedTarget as Node | null)) {
      close()
    }
  }

  host.addEventListener('focusout', handleFocusOut)
  armedValueFields.set(field, close)
}

/**
 * Creates the field that carries a component's value into its form: a native control the browser
 * validates and submits, left out of the accessibility tree and the tab order, which hands the
 * focus it gets, from a validation or an extension, to the element the user works in. The
 * component lays it over itself, never with `display: none` or `hidden`, so the browser shows its
 * message there.
 *
 * @param tagName - `textarea` for one text value, `select` for a choice from a list, `input` where
 * the value needs a `pattern`
 * @param getFocusTarget - Returns the element that takes the focus instead of the field
 * @param host - The element the focus has to leave for the browser's message to close
 * @returns The field, not yet in the document
 */
export const createValueField = <K extends 'input' | 'select' | 'textarea'>(
  tagName: K,
  getFocusTarget: () => HTMLElement | null | undefined,
  host: Element
): HTMLElementTagNameMap[K] => {
  const field = document.createElement(tagName)

  field.tabIndex = -1
  field.setAttribute('aria-hidden', 'true')
  field.autocomplete = 'off'
  field.addEventListener('focus', () => {
    getFocusTarget()?.focus()
    armValueFieldBubble(field, host)
  })

  return field
}

/**
 * Gives a value field the form options of its component: `disabled`, `readOnly` and `required` as
 * they are, and a `name` only when the page gave one, since a field without a name is left out of
 * the submitted data. A select has no read-only state, so it ignores `readOnly`.
 *
 * @param field - The value field
 * @param options - The component's form options
 */
export const configureValueField = (
  field: ValueField,
  { disabled, name, readOnly = false, required }: ValueFieldOptions
): void => {
  field.disabled = disabled
  field.required = required

  if (!(field instanceof HTMLSelectElement)) {
    field.readOnly = readOnly
  }

  if (name) {
    field.name = name
  } else {
    field.removeAttribute('name')
  }
}

/**
 * Writes the value of a value field: the text of an input or a textarea, and for a select the
 * options it holds, rebuilt so that exactly the given values are selected, one key each in the
 * submitted data, and the values a native reset puts back are selected by default, the given
 * values when no reset value is given; the options hold both lists. A select that is not multiple
 * takes the first value only, and without a value holds one empty option, so it still posts its
 * name as a native select with a placeholder option does. A value list given to a text field is
 * joined with commas.
 *
 * @param field - The value field
 * @param value - The value, or the values of a multiple choice
 * @param resetValue - For a select, the value a native reset of the form puts back, the value itself
 *   when omitted; a text field keeps its own default
 * @returns `true` when the value differs from the one last written, for a select, or from the
 *   text of the field
 */
export const writeValueField = (
  field: ValueField,
  value: string | string[],
  resetValue: string | string[] = value
): boolean => {
  if (field instanceof HTMLSelectElement) {
    const toValues = (from: string | string[]) => {
      const list = [from].flat()
      return field.multiple ? list : [list[0] ?? '']
    }

    const values = toValues(value)
    const key = JSON.stringify([value].flat())
    const isChanged = writtenSelections.get(field) !== key
    const options = values.map(item => new Option(item, item, false, true))

    for (const item of toValues(resetValue)) {
      const option = options.find(entry => entry.value === item && !entry.defaultSelected)

      if (option) {
        option.defaultSelected = true
      } else {
        options[item ? 'push' : 'unshift'](new Option(item, item, true, false))
      }
    }

    writtenSelections.set(field, key)
    field.replaceChildren(...options)
    return isChanged
  }

  const text = Array.isArray(value) ? value.join(',') : value

  if (field.value === text) {
    return false
  }

  field.value = text
  return true
}

/**
 * Sends `input` and `change` from a value field, as a native field does when its value changes.
 *
 * @param field - The value field
 */
export const dispatchValueChange = (field: ValueField): void => {
  field.dispatchEvent(new Event('input', { bubbles: true }))
  field.dispatchEvent(new Event('change', { bubbles: true }))
}

/**
 * Lays a value field along the start edge of the element it stands for when the field sits next to
 * that element rather than inside it, such as after a button: the field takes the element's top
 * and height and keeps its own narrow width, so the browser shows its message under the element
 * and the field never reaches past it. Called when the field is reported invalid, which happens
 * before the browser shows the message.
 *
 * @param field - The value field, positioned absolutely
 * @param target - The element the field stands for
 */
export const alignValueField = (field: ValueField, target: Element): void => {
  const fieldRect = field.getBoundingClientRect()
  const targetRect = target.getBoundingClientRect()
  const style = getComputedStyle(field)
  const offset = getComputedStyle(target).direction === 'rtl' ? targetRect.right - fieldRect.right : targetRect.left - fieldRect.left

  field.style.top = `${Number.parseFloat(style.top) + targetRect.top - fieldRect.top}px`
  field.style.left = `${Number.parseFloat(style.left) + offset}px`
  field.style.height = `${targetRect.height}px`
}
