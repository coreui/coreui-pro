/**
 * --------------------------------------------------------------------------
 * CoreUI PRO stepper.js
 * License (https://coreui.io/pro/license/)
 * --------------------------------------------------------------------------
 */

import BaseComponent from './base-component.js'
import EventHandler from './dom/event-handler.js'
import Manipulator from './dom/manipulator.js'
import SelectorEngine from './dom/selector-engine.js'
import { onDocumentReady } from './util/component-functions.js'
import { focusFirstUsable, rootActiveElement } from './util/focus.js'
import {
  defineJQueryPlugin, getNextActiveElement, getUID, isForwardKey, isRTL, isVisible, jQueryDispatch, reflow
} from './util/index.js'
import { activeOrClickedElement, trackPress } from './util/press.js'

/**
 * Constants
 */

const NAME = 'stepper'
const DATA_KEY = 'coreui.stepper'
const EVENT_KEY = `.${DATA_KEY}`

const EVENT_FINISH = `finish${EVENT_KEY}`
const EVENT_RESET = `reset${EVENT_KEY}`
const EVENT_STEP_CHANGE = `stepChange${EVENT_KEY}`
const EVENT_STEP_CHANGED = `stepChanged${EVENT_KEY}`
const EVENT_CLICK_DATA_API = `click${EVENT_KEY}`
const EVENT_KEYDOWN = `keydown${EVENT_KEY}`
const EVENT_LOAD_DATA_API = `load${EVENT_KEY}`

const CLASS_NAME_ACTIVE = 'active'
const CLASS_NAME_COMPLETE = 'complete'
const CLASS_NAME_DISABLED = 'disabled'
const CLASS_NAME_SHOW = 'show'
const CLASS_NAME_STEPPER_LABEL = 'stepper-label'
const CLASS_NAME_VISUALLY_HIDDEN = 'visually-hidden'

const SELECTOR_DATA_STEPPER = '[data-coreui-stepper]'
const SELECTOR_STEPPER = '.stepper'
const SELECTOR_STEPPER_ACTION = '[data-coreui-stepper-action]'
const SELECTOR_STEPPER_ACTION_FINISH = '[data-coreui-stepper-action="finish"]'
const SELECTOR_STEPPER_ACTIONS = '.stepper-actions'
const SELECTOR_ACTIONS_FINISH = `${SELECTOR_STEPPER} > ${SELECTOR_STEPPER_ACTIONS} ${SELECTOR_STEPPER_ACTION_FINISH}`
const SELECTOR_STEPPER_BUTTON = '.stepper-button'
const SELECTOR_STEPPER_CURRENT_LABEL = '[data-coreui-stepper-current]'
const SELECTOR_STEPPER_INDICATOR = '.stepper-indicator'
const SELECTOR_STEPPER_ITEM = '.stepper-item'
const SELECTOR_STEPPER_LABEL = '.stepper-label'
const SELECTOR_STEPPER_OVERFLOW = '.stepper-overflow'
const SELECTOR_STEPPER_PANE = '.stepper-content > .stepper-pane'
const SELECTOR_STEPPER_STEP_CONTENT = '.stepper-step-content'
const SELECTOR_STEPPER_STEPS = '.stepper-steps'

const ARROW_LEFT_KEY = 'ArrowLeft'
const ARROW_RIGHT_KEY = 'ArrowRight'
const ARROW_UP_KEY = 'ArrowUp'
const ARROW_DOWN_KEY = 'ArrowDown'
const HOME_KEY = 'Home'
const END_KEY = 'End'

type StepChangeRequest = {
  finish: boolean
  from: number
  to: number | null
}

type StepperConfig = {
  ariaCurrentStepLabel: string
  beforeStepChange: ((request: StepChangeRequest) => boolean | void) | null
  linear: boolean
}

const Default: StepperConfig = {
  ariaCurrentStepLabel: 'current step',
  beforeStepChange: null,
  linear: true
}

const DefaultType = {
  ariaCurrentStepLabel: 'string',
  beforeStepChange: '(function|null)',
  linear: 'boolean'
}

/**
 * Class definition
 */

class Stepper extends BaseComponent {
  protected declare _config: StepperConfig
  protected declare _steps: HTMLElement[]
  protected declare _activeIndex: number
  protected declare _initialIndex: number
  protected declare _insertedLabels: HTMLElement[]
  protected declare _isFinished: boolean
  protected declare _inGate: boolean
  protected declare _tabPattern: boolean
  protected declare _uid: string
  protected declare _resizeObserver: ResizeObserver | null

  constructor(element?: string | Element | null, config?: Partial<StepperConfig> | null) {
    super(element, config)

    this._uid = getUID(NAME)
    this._steps = this._getSteps()
    this._activeIndex = this._getStartIndex()
    this._initialIndex = this._activeIndex
    this._insertedLabels = []
    this._isFinished = false
    this._inGate = false
    this._tabPattern = false
    this._resizeObserver = null

    this._refresh(true)

    const list = this._getList()
    if (list && typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(() => this._setOrientation())
      this._resizeObserver.observe(list)
    }

    EventHandler.on(this._element, EVENT_KEYDOWN, SELECTOR_STEPPER_BUTTON, event => this._keydown(event))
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
  showStep(stepOrNumber: HTMLElement | number): void {
    if (this._isFinished || this._inGate) {
      return
    }

    const target = typeof stepOrNumber === 'number' ?
      stepOrNumber - 1 :
      this._steps.indexOf((stepOrNumber as HTMLElement).closest(SELECTOR_STEPPER_ITEM) as HTMLElement)

    if (target < 0 || target >= this._steps.length || target === this._activeIndex) {
      return
    }

    const counted = this._getCountedIndexes()

    if (!counted.includes(target)) {
      return
    }

    const isForward = target > this._activeIndex

    if (this._config.linear && isForward && counted.indexOf(target) > counted.indexOf(this._activeIndex) + 1) {
      return
    }

    if (isForward && this._activeIndex >= 0 && !this._askGate(target + 1, false)) {
      return
    }

    this._goTo(target)
  }

  next(): void {
    if (this._isFinished || this._inGate) {
      return
    }

    const counted = this._getCountedIndexes()
    const next = counted[counted.indexOf(this._activeIndex) + 1]

    if (next === undefined) {
      this.finish()
      return
    }

    this.showStep(next + 1)
  }

  prev(): void {
    if (this._isFinished || this._inGate) {
      return
    }

    const counted = this._getCountedIndexes()
    const prev = counted[counted.indexOf(this._activeIndex) - 1]

    if (prev !== undefined) {
      this.showStep(prev + 1)
    }
  }

  finish(): void {
    if (this._isFinished || this._inGate || this._activeIndex < 0) {
      return
    }

    const counted = this._getCountedIndexes()

    if (this._activeIndex !== counted.at(-1)) {
      return
    }

    if (!this._askGate(null, true)) {
      return
    }

    const step = this._steps[this._activeIndex]
    this._isFinished = true
    this._render()

    const finishHandler = () => {
      EventHandler.trigger(this._element, EVENT_FINISH)
    }

    const content = this._getStepContent(step)

    if (content) {
      this._animateHeight(content, false, finishHandler)
    } else {
      this._showPane(-1)
      finishHandler()
    }
  }

  reset(): void {
    if (!this._steps.length) {
      return
    }

    const focused = activeOrClickedElement(this._element)
    const start = Math.max(this._initialIndex, 0)
    const changes = this._isFinished || start !== this._activeIndex
    const part = focused?.closest(`${SELECTOR_STEPPER_PANE}, ${SELECTOR_STEPPER_STEP_CONTENT}`)
    const taken = (Boolean(part) && this._element.contains(part!) && part !== this._getStepPart(start)) || this._isStepTarget(focused)

    if (changes) {
      EventHandler.trigger(this._element, EVENT_STEP_CHANGE, { index: start + 1 })
    }

    this._isFinished = false
    this._activeIndex = start
    this._openStep(start)
    this._render()

    EventHandler.trigger(this._element, EVENT_RESET)

    if (changes) {
      this._stepChanged(start, focused, taken)
    } else {
      this._restoreFocus(focused, start, taken)
    }
  }

  update(): void {
    this._refresh(false)
  }

  override dispose(): void {
    this._resizeObserver?.disconnect()

    for (const suffix of SelectorEngine.find(SELECTOR_STEPPER_CURRENT_LABEL, this._element)) {
      suffix.remove()
    }

    for (const label of this._insertedLabels) {
      label.replaceWith(...label.childNodes)
    }

    super.dispose()
  }

  // Private
  _refresh(open: boolean): void {
    const visibleBefore = this._isFinished ? -1 : this._activeIndex

    this._steps = this._getSteps()

    for (const step of this._steps) {
      this._prepareLabel(step)
    }

    this._activeIndex = Math.min(this._activeIndex, this._steps.length - 1)
    this._initialIndex = Math.min(this._initialIndex, this._steps.length - 1)

    const visibleAfter = this._isFinished ? -1 : this._activeIndex

    if (open || visibleBefore !== visibleAfter) {
      this._openStep(visibleAfter)
    }

    this._render()

    if (visibleBefore !== visibleAfter && visibleBefore >= 0 && visibleAfter >= 0) {
      EventHandler.trigger(this._element, EVENT_STEP_CHANGED, { index: visibleAfter + 1 })
    }
  }

  _getList(): HTMLElement | null {
    return SelectorEngine.findOne(`:scope > ${SELECTOR_STEPPER_STEPS}, :scope > ${SELECTOR_STEPPER_OVERFLOW} > ${SELECTOR_STEPPER_STEPS}`, this._element)
  }

  _getSteps(): HTMLElement[] {
    const list = this._getList()
    return list ? SelectorEngine.children(list, SELECTOR_STEPPER_ITEM) : []
  }

  _getButton(step: HTMLElement | undefined): HTMLButtonElement | null {
    return step ? SelectorEngine.findOne<HTMLButtonElement>(`:scope > ${SELECTOR_STEPPER_BUTTON}`, step) : null
  }

  _getLabel(step: HTMLElement | undefined): HTMLElement | null {
    return step ? (this._getButton(step) ?? SelectorEngine.findOne(`:scope > ${SELECTOR_STEPPER_LABEL}`, step)) : null
  }

  _getStepContent(step: HTMLElement | undefined): HTMLElement | null {
    return step ? SelectorEngine.findOne(`:scope > ${SELECTOR_STEPPER_STEP_CONTENT}`, step) : null
  }

  _getPanes(): HTMLElement[] {
    return SelectorEngine.find(`:scope > ${SELECTOR_STEPPER_PANE}`, this._element)
  }

  _getStepPart(index: number): HTMLElement | null {
    return this._getPanes()[index] ?? this._getStepContent(this._steps[index])
  }

  _getStartIndex(): number {
    const current = this._steps.findIndex(step => step.matches('[aria-current="step"]') || this._getButton(step)?.matches('[aria-current="step"]'))

    if (current !== -1) {
      return current
    }

    return this._steps.findLastIndex(step => step.classList.contains(CLASS_NAME_ACTIVE))
  }

  _getCountedIndexes(): number[] {
    return [...this._steps.keys()].filter(index => !this._getButton(this._steps[index])?.classList.contains(CLASS_NAME_DISABLED))
  }

  _isStepTarget(element: Element | null): boolean {
    return Boolean(element) && this._steps.some(step => this._getLabel(step) === element)
  }

  _askGate(to: number | null, finish: boolean): boolean {
    const { beforeStepChange } = this._config

    if (!beforeStepChange) {
      return true
    }

    this._inGate = true

    try {
      return beforeStepChange({ finish, from: this._activeIndex + 1, to }) !== false
    } finally {
      this._inGate = false
    }
  }

  _goTo(target: number): void {
    const previous = this._activeIndex
    const focused = activeOrClickedElement(this._element)
    const part = previous >= 0 ? this._getStepPart(previous) : null
    const taken = Boolean(part?.contains(focused)) || this._isStepTarget(focused)
    const content = this._getStepContent(this._steps[target])

    EventHandler.trigger(this._element, EVENT_STEP_CHANGE, { index: target + 1 })

    this._activeIndex = target

    const previousContent = previous >= 0 ? this._getStepContent(this._steps[previous]) : null
    if (previousContent) {
      this._animateHeight(previousContent, false)
    }

    this._showPane(target)
    this._render()

    if (content) {
      const label = this._getLabel(this._steps[target])

      this._animateHeight(content, true, () => {
        if (label && rootActiveElement(this._element) === label) {
          const { bottom, top } = label.getBoundingClientRect()

          if (top < 0 || bottom > window.innerHeight) {
            label.scrollIntoView({ block: 'center' })
          }
        }

        this._stepChanged(target, focused, taken)
      })

      if (taken) {
        label?.focus()
      }

      return
    }

    this._stepChanged(target, focused, taken)
  }

  _stepChanged(index: number, focused: Element | null, taken: boolean): void {
    EventHandler.trigger(this._element, EVENT_STEP_CHANGED, { index: index + 1 })
    this._restoreFocus(focused, index, taken)
  }

  _restoreFocus(focused: Element | null, index: number, taken: boolean): void {
    const active = activeOrClickedElement(this._element) ?? document.activeElement

    if (!focused || focused === document.body || !(active === document.body || (active === focused && (taken || !isVisible(focused) || focused.matches(':disabled'))))) {
      return
    }

    const actions = this._getActions()
    const finish = actions?.contains(focused) ? SelectorEngine.findOne<HTMLElement>(SELECTOR_STEPPER_ACTION_FINISH, actions) : null
    focusFirstUsable([finish, this._getLabel(this._steps[index])])
  }

  _getActions(): HTMLElement | null {
    return SelectorEngine.findOne(`:scope > ${SELECTOR_STEPPER_ACTIONS}`, this._element)
  }

  _isActionOfInactiveStep(action: Element): boolean {
    const content = action.closest(SELECTOR_STEPPER_STEP_CONTENT)
    return Boolean(content) && content!.parentElement !== this._steps[this._activeIndex]
  }

  _prepareLabel(step: HTMLElement): void {
    if (this._getLabel(step)) {
      return
    }

    const label = document.createElement('span')
    label.classList.add(CLASS_NAME_STEPPER_LABEL)
    this._insertedLabels.push(label)

    const nodes = Array.from(step.childNodes)

    for (const node of nodes) {
      if (node instanceof Element && node.matches(`${SELECTOR_STEPPER_STEP_CONTENT}, ${SELECTOR_STEPPER_INDICATOR}`)) {
        continue
      }

      label.append(node)
    }

    const indicator = SelectorEngine.findOne(`:scope > ${SELECTOR_STEPPER_INDICATOR}`, step)
    if (indicator) {
      indicator.after(label)
    } else {
      step.prepend(label)
    }
  }

  _getStepName(step: HTMLElement): string {
    const label = this._getLabel(step)

    if (!label) {
      return ''
    }

    const clone = label.cloneNode(true) as HTMLElement
    clone.querySelector(SELECTOR_STEPPER_CURRENT_LABEL)?.remove()
    return clone.textContent!.trim()
  }

  _render(): void {
    const list = this._getList()
    const panes = this._getPanes()
    const counted = this._getCountedIndexes()
    const position = counted.indexOf(this._activeIndex)
    const tabPattern = this._steps.length > 0 && panes.length > 0 && this._steps.every(step => this._getButton(step))

    if (tabPattern !== this._tabPattern) {
      this._removeRoles()
      this._tabPattern = tabPattern
    }

    if (list && this._tabPattern) {
      list.setAttribute('role', 'tablist')
    }

    this._setOrientation()

    for (const [index, step] of this._steps.entries()) {
      const button = this._getButton(step)
      const label = this._getLabel(step)!
      const content = this._getStepContent(step)
      const pane = panes[index] ?? null
      const isCurrent = !this._isFinished && index === this._activeIndex
      const reached = this._isFinished || index <= this._activeIndex

      step.classList.toggle(CLASS_NAME_ACTIVE, reached)
      step.classList.toggle(CLASS_NAME_COMPLETE, this._isFinished || index < this._activeIndex)

      if (!label.id) {
        const id = `${this._uid}-${index + 1}`
        label.id = document.getElementById(id) ? getUID(`${id}-`) : id
      }

      this._setCurrent(step, !button && isCurrent)
      this._setCurrentSuffix(label, !button && isCurrent)

      if (button) {
        this._setCurrent(button, isCurrent)
        button.disabled = this._isFinished || !counted.includes(index) || (this._config.linear && counted.indexOf(index) > position + 1)
      } else {
        label.setAttribute('tabindex', '-1')
      }

      const part = pane ?? content
      this._setPartRoles(step, button, label, part, isCurrent)
    }

    this._updateActions(counted, position)
  }

  _updateActions(counted: number[], position: number): void {
    const actions = this._getActions()

    if (!actions) {
      return
    }

    actions.hidden = this._isFinished

    for (const button of SelectorEngine.find<HTMLButtonElement>(SELECTOR_STEPPER_ACTION, actions)) {
      const action = Manipulator.getDataAttribute(button, 'stepper-action')

      if (action === 'prev') {
        button.disabled = position < 1
      } else if (action === 'next' || action === 'finish') {
        button.hidden = (position === counted.length - 1) === (action === 'next')
      }
    }
  }

  _setCurrent(element: HTMLElement, isCurrent: boolean): void {
    if (isCurrent) {
      element.setAttribute('aria-current', 'step')
    } else {
      element.removeAttribute('aria-current')
    }
  }

  _setCurrentSuffix(label: HTMLElement, isCurrent: boolean): void {
    SelectorEngine.findOne(SELECTOR_STEPPER_CURRENT_LABEL, label)?.remove()

    if (!isCurrent) {
      return
    }

    const element = document.createElement('span')
    element.classList.add(CLASS_NAME_VISUALLY_HIDDEN)
    element.setAttribute('data-coreui-stepper-current', '')
    element.textContent = ` ${this._config.ariaCurrentStepLabel}`
    label.append(element)
  }

  _setPartRoles(step: HTMLElement, button: HTMLButtonElement | null, label: HTMLElement, part: HTMLElement | null, isCurrent: boolean): void {
    if (part && !part.id) {
      part.id = `${label.id}-content`
    }

    if (part) {
      button?.setAttribute('aria-controls', part.id)
    } else {
      button?.removeAttribute('aria-controls')
    }

    if (this._tabPattern) {
      step.setAttribute('role', 'presentation')
      button!.setAttribute('role', 'tab')
      button!.setAttribute('aria-selected', String(isCurrent))
      button!.setAttribute('tabindex', isCurrent ? '0' : '-1')
    } else if (part?.matches(SELECTOR_STEPPER_STEP_CONTENT)) {
      button?.setAttribute('aria-expanded', String(isCurrent))
      button?.setAttribute('aria-disabled', String(isCurrent))
    } else {
      button?.removeAttribute('aria-expanded')
      button?.removeAttribute('aria-disabled')
    }

    if (!part) {
      return
    }

    part.setAttribute('role', this._tabPattern ? 'tabpanel' : 'region')

    if (this._tabPattern) {
      part.setAttribute('tabindex', '0')
    }

    if (button) {
      part.setAttribute('aria-labelledby', label.id)
      part.removeAttribute('aria-label')
    } else {
      part.removeAttribute('aria-labelledby')
      part.setAttribute('aria-label', this._getStepName(step))
    }
  }

  _removeRoles(): void {
    const list = this._getList()
    list?.removeAttribute('role')
    list?.removeAttribute('aria-orientation')

    for (const [index, step] of this._steps.entries()) {
      step.removeAttribute('role')
      this._getStepPart(index)?.removeAttribute('tabindex')

      for (const name of ['role', 'aria-selected', 'aria-expanded', 'aria-disabled', 'tabindex']) {
        this._getButton(step)?.removeAttribute(name)
      }
    }
  }

  _isVertical(): boolean {
    const list = this._getList()

    if (!list) {
      return true
    }

    const style = getComputedStyle(list)
    return style.display !== 'flex' && !style.gridAutoFlow.includes('column')
  }

  _setOrientation(): void {
    const list = this._getList()

    if (list && this._tabPattern) {
      list.setAttribute('aria-orientation', this._isVertical() ? 'vertical' : 'horizontal')
    }
  }

  _showPane(index: number): void {
    for (const [paneIndex, pane] of this._getPanes().entries()) {
      const isActive = paneIndex === index
      pane.classList.toggle(CLASS_NAME_ACTIVE, isActive)
      pane.classList.toggle(CLASS_NAME_SHOW, isActive)
    }
  }

  _openStep(index: number): void {
    this._showPane(index)

    for (const [stepIndex, step] of this._steps.entries()) {
      const content = this._getStepContent(step)

      if (!content) {
        continue
      }

      const isOpen = stepIndex === index
      this._queueCallback(() => {
        content.style.height = ''
        content.style.overflow = ''
      }, content, false)
      content.classList.toggle(CLASS_NAME_SHOW, isOpen)
      content.setAttribute('aria-hidden', String(!isOpen))
    }
  }

  _animateHeight(element: HTMLElement, expand: boolean, callback?: () => void): void {
    const startHeight = expand ? 0 : element.scrollHeight
    const hidesFocus = !expand && element.contains(rootActiveElement(element))

    element.classList.add(CLASS_NAME_SHOW)

    if (!hidesFocus) {
      element.setAttribute('aria-hidden', String(!expand))
    }

    element.style.height = `${startHeight}px`
    element.style.overflow = 'hidden'

    reflow(element)

    element.style.height = `${expand ? element.scrollHeight : 0}px`
    this._queueCallback(() => {
      element.style.overflow = ''
      element.style.height = ''
      element.classList.toggle(CLASS_NAME_SHOW, expand)

      if (hidesFocus) {
        element.setAttribute('aria-hidden', 'true')
      }

      callback?.()
    }, element, true)
  }

  _keydown(event: any): void {
    if (![ARROW_LEFT_KEY, ARROW_RIGHT_KEY, ARROW_UP_KEY, ARROW_DOWN_KEY, HOME_KEY, END_KEY].includes(event.key)) {
      return
    }

    if (event.altKey || event.ctrlKey || event.metaKey) {
      return
    }

    if (!this._tabPattern && !this._isVertical()) {
      return
    }

    event.stopPropagation()
    event.preventDefault()

    const buttons = this._steps.map(step => this._getButton(step)).filter(button => button && !button.disabled) as HTMLButtonElement[]
    let nextActiveElement

    switch (event.key) {
      case HOME_KEY: {
        nextActiveElement = buttons[0]
        break
      }

      case END_KEY: {
        nextActiveElement = buttons.at(-1)
        break
      }

      default: {
        nextActiveElement = getNextActiveElement(buttons, event.delegateTarget, isForwardKey(event.key, isRTL(this._element)), true)
      }
    }

    nextActiveElement?.focus({ preventScroll: true })
  }

  // Static
  static jQueryInterface(this: any, config: any, ...args: any[]): void {
    return jQueryDispatch(this, Stepper, config, args)
  }

  static _getStepperOf(element: Element): Stepper | null {
    const stepperElement = element.closest(SELECTOR_STEPPER)

    if (!stepperElement) {
      return null
    }

    return stepperElement.matches(SELECTOR_DATA_STEPPER) ? Stepper.getOrCreateInstance(stepperElement) : Stepper.getInstance(stepperElement)
  }
}

/**
 * Data API implementation
 */

trackPress()

EventHandler.on(document, EVENT_CLICK_DATA_API, SELECTOR_STEPPER_BUTTON, function (event) {
  const stepper = Stepper._getStepperOf(this)

  if (!stepper) {
    return
  }

  event.preventDefault()
  stepper.showStep(this)
})

EventHandler.on(document, EVENT_KEYDOWN, SELECTOR_ACTIONS_FINISH, event => {
  if (event.repeat && event.key === 'Enter') {
    event.preventDefault()
  }
})

EventHandler.on(document, EVENT_CLICK_DATA_API, SELECTOR_STEPPER_ACTION, function (event) {
  const action = Manipulator.getDataAttribute(this, 'stepper-action')
  const stepper = Stepper._getStepperOf(this)

  if (!stepper) {
    return
  }

  event.preventDefault()

  if (event.detail > 1 && this.matches(SELECTOR_ACTIONS_FINISH)) {
    return
  }

  if (stepper._isActionOfInactiveStep(this)) {
    return
  }

  if (['next', 'prev', 'finish', 'reset'].includes(action as string)) {
    (stepper as any)[action as string]()
  }
})

onDocumentReady(window, EVENT_LOAD_DATA_API, () => {
  for (const element of SelectorEngine.find(SELECTOR_DATA_STEPPER)) {
    Stepper.getOrCreateInstance(element)
  }
})

/**
 * jQuery integration
 */

defineJQueryPlugin(Stepper)

export default Stepper
export type { StepChangeRequest, StepperConfig }
