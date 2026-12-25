/**
 * --------------------------------------------------------------------------
 * CoreUI PRO toaster.ts
 * License (https://coreui.io/pro/license/)
 * --------------------------------------------------------------------------
 */

import BaseComponent from './base-component.js'
import EventHandler from './dom/event-handler.js'
import Toast, { type ToastConfig } from './toast.js'
import { announce, type AnnouncePriority } from './util/announce.js'
import {
  containsFocus, focusFirstUsable, handFocusBack, isLeavingField, rootActiveElement
} from './util/focus.js'
import { watchHover } from './util/hover.js'
import { followTopModal, onLayersChange } from './util/layers.js'
import type { TemplateContentEntry } from './util/template-factory.js'
import { DefaultAllowlist, sanitizeByConfig, type SanitizerAllowList } from './util/sanitizer.js'
import {
  defineJQueryPlugin, execute, executeAfterTransition, getElement, getTransitionDurationFromElement, getUID, isElement,
  jQueryDispatch, noop
} from './util/index.js'

/**
 * Constants
 */

const NAME = 'toaster'
const DATA_KEY = 'coreui.toaster'
const EVENT_KEY = `.${DATA_KEY}`

const EVENT_ADD = `add${EVENT_KEY}`
const EVENT_CLICK = `click${EVENT_KEY}`
const EVENT_MOUSEOVER = `mouseover${EVENT_KEY}`
const EVENT_MOUSEOUT = `mouseout${EVENT_KEY}`
const EVENT_FOCUSIN = `focusin${EVENT_KEY}`
const EVENT_FOCUSOUT = `focusout${EVENT_KEY}`
const EVENT_REMOVE = `remove${EVENT_KEY}`
const EVENT_HIDE_TOAST = 'hide.coreui.toast'
const EVENT_HIDDEN_TOAST = 'hidden.coreui.toast'

const CLASS_NAME_CONTAINER = 'toast-container'
const CLASS_NAME_STACK = 'toast-container-stack'
const CLASS_NAME_INSTANT = 'toast-instant'
const CLASS_NAME_SHOW = 'show'
const CLASS_NAME_TRANSLUCENT = 'toast-translucent'
const CLASS_NAME_ROW = 'toast-row'

const SELECTOR_TITLE = '.toast-title'
const SELECTOR_DESCRIPTION = '.toast-description'
const SELECTOR_ACTION = '.toast-action'
const SELECTOR_HEADER = '.toast-header'
const SELECTOR_CLOSE = '.btn-close'

const ATTRIBUTE_ID = 'data-coreui-toast-id'
const ATTRIBUTE_LIMITED = 'data-coreui-limited'
const ATTRIBUTE_STACK_INDEX = 'data-coreui-stack-index'
const ATTRIBUTE_STACK_HIDDEN = 'data-coreui-stack-hidden'
const ATTRIBUTE_UPDATE_KEY = 'data-coreui-update-key'

const PROPERTY_STACK_INDEX = '--cui-toast-stack-index'
const STACK_VISIBLE = 3
const GLIDE_ID = 'coreui.toaster.glide'

const PROPERTY_STACK_BEFORE = '--cui-toast-stack-before'
const PROPERTY_STACK_COUNT = '--cui-toast-stack-count'
const PROPERTY_STACK_FRONT_HEIGHT = '--cui-toast-stack-front-height'
const PROPERTY_STACK_HEIGHTS = '--cui-toast-stack-heights'
const PROPERTY_TOAST_HEIGHT = '--cui-toast-height'
const PROPERTY_ENTER_TRANSLATE = '--cui-toast-enter-translate'
const PROPERTY_LEAVE_TRANSLATE = '--cui-toast-leave-translate'

const EDGES: Record<string, string> = {
  auto: '',
  bottom: '0 calc(100% + var(--cui-toast-container-inset))',
  end: 'calc(var(--cui-toast-inline-sign) * (100% + var(--cui-toast-container-inset))) 0',
  start: 'calc(var(--cui-toast-inline-sign) * (-100% - var(--cui-toast-container-inset))) 0',
  top: '0 calc(-100% - var(--cui-toast-container-inset))'
}

const PLACEMENTS = [
  'top-start',
  'top-center',
  'top-end',
  'middle-start',
  'middle-center',
  'middle-end',
  'bottom-start',
  'bottom-center',
  'bottom-end'
]

const TEMPLATE = [
  '<div class="toast">',
  '  <div class="toast-header">',
  '    <strong class="toast-title"></strong>',
  '    <button type="button" class="btn-close" data-coreui-dismiss="toast"></button>',
  '  </div>',
  '  <div class="toast-body">',
  '    <div class="toast-description"></div>',
  '    <button type="button" class="btn btn-sm toast-action"></button>',
  '    <button type="button" class="btn-close" data-coreui-dismiss="toast"></button>',
  '  </div>',
  '</div>'
].join('')

const Default: ToasterConfig = {
  allowList: DefaultAllowlist,
  ariaCloseLabel: 'Close',
  ariaLabel: 'Notifications',
  container: 'body',
  enter: 'auto',
  html: false,
  leave: 'auto',
  limit: 3,
  pauseOnHover: true,
  placement: 'top-end',
  sanitize: true,
  sanitizeFn: null,
  stack: false,
  timeout: 5000
}

const DefaultType = {
  allowList: 'object',
  ariaCloseLabel: 'string',
  ariaLabel: 'string',
  container: '(string|element)',
  enter: 'string',
  html: 'boolean',
  leave: 'string',
  limit: 'number',
  pauseOnHover: 'boolean',
  placement: 'string',
  sanitize: 'boolean',
  sanitizeFn: '(null|function)',
  stack: 'boolean',
  timeout: 'number'
}

const ToastDefault: ToastOptions = {
  dismissible: true,
  priority: 'normal'
}

const ToastDefaultType = {
  action: '(object|null|undefined)',
  class: '(string|undefined)',
  data: '(object|undefined)',
  description: '(string|element|function|undefined)',
  dismissible: 'boolean',
  id: '(string|undefined)',
  instant: '(boolean|undefined)',
  onClose: '(function|undefined)',
  onRemove: '(function|undefined)',
  priority: 'string',
  theme: '(string|undefined)',
  timeout: '(number|undefined)',
  title: '(string|element|function|undefined)',
  translucent: '(boolean|undefined)'
}

/**
 * Types
 */

type Edge = 'auto' | 'bottom' | 'end' | 'start' | 'top'

type ToasterConfig = {
  allowList: SanitizerAllowList
  ariaCloseLabel: string
  ariaLabel: string
  container: string | Element
  enter: Edge
  html: boolean
  leave: Edge
  limit: number
  pauseOnHover: boolean
  placement: 'top-start' | 'top-center' | 'top-end' | 'middle-start' | 'middle-center' | 'middle-end' | 'bottom-start' | 'bottom-center' | 'bottom-end'
  sanitize: boolean
  sanitizeFn: ((unsafeHtml: string) => string) | null
  stack: boolean
  timeout: number
}

type ToastAction = {
  label: string
  onClick?: (event: Event, toast: ToastObject) => void
}

type ToastOptions = {
  action?: ToastAction | null
  class?: string
  data?: Record<string, unknown>
  description?: TemplateContentEntry
  dismissible?: boolean
  id?: string
  instant?: boolean
  onClose?: (toast: ToastObject) => void
  onRemove?: (toast: ToastObject) => void
  priority?: AnnouncePriority
  theme?: string
  timeout?: number
  title?: TemplateContentEntry
  translucent?: boolean
}

type ToastObject = ToastOptions & {
  element: HTMLElement
  id: string
  limited: boolean
  updateKey: number
}

type ToastUpdate = ToastOptions | ((previous: ToastObject) => ToastOptions)

type PromiseState<Value> = ToastOptions | TemplateContentEntry | ((value: Value) => ToastOptions | TemplateContentEntry)

type PromiseOptions<Value> = {
  error: PromiseState<unknown>
  loading: ToastOptions | TemplateContentEntry
  success: PromiseState<Value>
}

type Entry = {
  instance: Toast
  leaving: boolean
  stopAnnouncement: () => void
  stopLimit: () => void
  toast: ToastObject
}

/**
 * Class definition
 */

class Toaster extends BaseComponent {
  protected declare _config: ToasterConfig
  protected declare _entries: Map<string, Entry>
  protected declare _ownsContainer: boolean
  protected declare _resizeObserver: ResizeObserver | null
  protected declare _order: number
  protected declare _paused: boolean
  protected declare _focusOrigin: HTMLElement | null
  protected declare _listeners: Array<() => void>

  constructor(element?: string | Element | null, config?: Partial<ToasterConfig> | null) {
    const ownsContainer = !getElement(element)
    super(ownsContainer ? document.createElement('div') : element, config)

    this._entries = new Map()
    this._order = 0
    this._paused = false
    this._ownsContainer = ownsContainer

    const edges = Object.keys(EDGES)
    for (const [option, values] of [['enter', edges], ['leave', edges], ['placement', PLACEMENTS]] as const) {
      if (!values.includes(this._config[option])) {
        throw new TypeError(`${NAME.toUpperCase()}: Option "${option}" provided value "${this._config[option]}" but expected one of ${values.join(', ')}.`)
      }
    }

    this._listeners = [watchHover(this._element)]
    if (ownsContainer) {
      const base = getElement(this._config.container)!
      this._element.className = `${CLASS_NAME_CONTAINER} ${CLASS_NAME_CONTAINER}-${this._config.placement}`
      this._element.popover = 'manual'
      base.append(this._element)
      followTopModal(this._element, this._element, base)
      this._listeners.push(onLayersChange(() => this._element.isConnected && followTopModal(this._element, this._element, base)))
    }

    this._element.setAttribute('role', 'region')
    this._element.setAttribute('aria-label', this._config.ariaLabel)

    const { enter, leave } = this._config
    for (const [property, edge] of [[PROPERTY_ENTER_TRANSLATE, enter], [PROPERTY_LEAVE_TRANSLATE, leave === 'auto' ? enter : leave]]) {
      if (EDGES[edge]) {
        this._element.style.setProperty(property, EDGES[edge])
      }
    }

    this._focusOrigin = null

    EventHandler.on(this._element, EVENT_FOCUSIN, ({ relatedTarget }) => {
      if (relatedTarget && !this._element.contains(relatedTarget)) {
        this._focusOrigin = relatedTarget
      }
    })
    EventHandler.on(this._element, EVENT_FOCUSOUT, ({ relatedTarget }) => {
      if (isLeavingField(this._element, relatedTarget)) {
        this._focusOrigin = null
      }
    })

    if (this._config.pauseOnHover) {
      for (const event of [EVENT_MOUSEOVER, EVENT_FOCUSIN]) {
        EventHandler.on(this._element, event, () => this.pause())
      }

      for (const event of [EVENT_MOUSEOUT, EVENT_FOCUSOUT]) {
        EventHandler.on(this._element, event, ({ relatedTarget }) => {
          if (!this._element.contains(relatedTarget)) {
            this.resume()
          }
        })
      }
    }

    this._resizeObserver = null
    if (this._config.stack) {
      this._element.classList.add(CLASS_NAME_STACK)
      this._resizeObserver = new ResizeObserver(() => this._layoutStack())
    }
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
  add(options: ToastOptions = {}): string {
    this._typeCheckConfig({ ...ToastDefault, ...options }, ToastDefaultType)

    const existing = this._entries.get(options.id ?? '')
    if (existing && !existing.leaving) {
      this.update(existing.toast.id, options)
      return existing.toast.id
    }

    if (existing) {
      this._remove(existing, false)
      return this.add(options)
    }

    const toast: ToastObject = {
      ...ToastDefault,
      ...options,
      element: document.createElement('div'),
      id: options.id ?? getUID(`${NAME}-`),
      limited: false,
      updateKey: 0
    }

    toast.element = this._render(toast)
    toast.element.setAttribute(ATTRIBUTE_ID, toast.id)
    toast.element.style.zIndex = String(++this._order)

    const instance = new Toast(toast.element, { delay: toast.timeout ?? this._config.timeout })
    const entry: Entry = {
      instance, leaving: false, stopAnnouncement: noop, stopLimit: noop, toast
    }
    this._entries.set(toast.id, entry)

    EventHandler.one(toast.element, EVENT_HIDE_TOAST, () => {
      entry.leaving = true
      this._handFocusBack(toast.element)
      if (!entry.toast.limited) {
        this._collapse(toast.element)
      }

      this._layoutStack()
      execute(entry.toast.onClose, [undefined, entry.toast])
    })
    EventHandler.one(toast.element, EVENT_HIDDEN_TOAST, () => this._remove(entry))
    EventHandler.on(toast.element, EVENT_CLICK, SELECTOR_ACTION, event => {
      execute(entry.toast.action?.onClick, [undefined, event, entry.toast])
    })

    const layout = this._layout()
    if (this._config.placement.startsWith('top')) {
      this._element.prepend(toast.element)
    } else {
      this._element.append(toast.element)
    }

    instance.show()
    this._settle(layout)
    this._applyLimit()
    this._announce(entry)

    this._resizeObserver?.observe(toast.element)
    EventHandler.trigger(this._element, EVENT_ADD, { id: toast.id })

    return toast.id
  }

  update(id: string, options: ToastUpdate): void {
    const entry = this._entries.get(id)

    if (!entry) {
      return
    }

    const previous = entry.toast
    const { element } = previous
    const next: ToastObject = {
      ...previous,
      ...execute(options, [undefined, previous]),
      element,
      id: previous.id,
      limited: previous.limited,
      updateKey: previous.updateKey + 1
    }

    this._typeCheckConfig(next, ToastDefaultType)

    const active = containsFocus(element) ? rootActiveElement(element) as HTMLElement : null
    const origin = this._focusOrigin
    active?.blur()
    const rendered = this._render(next)
    rendered.classList.toggle(CLASS_NAME_SHOW, element.classList.contains(CLASS_NAME_SHOW))
    element.className = rendered.className
    element.replaceChildren(...rendered.children)

    if (active) {
      if (focusFirstUsable([active.closest(SELECTOR_ACTION) && element.querySelector<HTMLElement>(SELECTOR_ACTION), element.querySelector<HTMLElement>(SELECTOR_CLOSE)])) {
        this._focusOrigin = origin
      } else {
        handFocusBack(this._element, origin)
      }
    }

    element.setAttribute(ATTRIBUTE_UPDATE_KEY, String(next.updateKey))

    if (next.timeout !== previous.timeout) {
      const config = (entry.instance as unknown as { _config: ToastConfig })._config
      config.autohide = false
      config.delay = next.timeout ?? this._config.timeout
      entry.instance._clearTimeout()
    }

    entry.toast = next
    this._layoutStack()
    this._announce(entry)
  }

  close(id?: string): void {
    for (const key of id ? [id] : [...this._entries.keys()]) {
      this._entries.get(key)?.instance.hide()
    }
  }

  promise<Value>(promise: Promise<Value>, options: PromiseOptions<Value>): Promise<Value> {
    const id = this.add({ ...this._promiseState(options.loading), timeout: 0 })

    promise.then(
      value => this._settlePromise(id, 'success', options.success, value),
      error => this._settlePromise(id, 'danger', options.error, error)
    )

    return promise
  }

  pause(): void {
    this._paused = true
    this._syncTimers()
  }

  resume(): void {
    this._paused = false
    this._syncTimers()
  }

  getToasts(): ToastObject[] {
    return [...this._entries.values()].map(entry => entry.toast)
  }

  override dispose(): void {
    const entries = [...this._entries.values()]
    this._entries.clear()

    for (const entry of entries) {
      entry.stopLimit()
      EventHandler.off(entry.toast.element, EVENT_KEY)
      entry.instance.dispose()
      entry.toast.element.remove()
    }

    this._resizeObserver?.disconnect()
    for (const stop of this._listeners) {
      stop()
    }

    if (this._ownsContainer) {
      this._element.remove()
    }

    super.dispose()
  }

  // Private
  _render(toast: ToastObject): HTMLElement {
    const wrapper = document.createElement('div')
    wrapper.innerHTML = TEMPLATE
    const element = wrapper.firstElementChild as HTMLElement

    this._setContent(element, SELECTOR_TITLE, toast.title)
    this._setContent(element, SELECTOR_DESCRIPTION, toast.description)
    this._setContent(element, SELECTOR_ACTION, toast.action?.label)
    const header = element.querySelector(SELECTOR_HEADER)!
    const body = element.querySelector('.toast-body')!

    if (toast.title) {
      body.querySelector(SELECTOR_CLOSE)!.remove()
    } else {
      header.remove()
    }

    for (const close of element.querySelectorAll(SELECTOR_CLOSE)) {
      if (toast.dismissible) {
        close.setAttribute('aria-label', this._config.ariaCloseLabel)
      } else {
        close.remove()
      }
    }

    body.classList.toggle(CLASS_NAME_ROW, body.querySelector(`${SELECTOR_ACTION}, ${SELECTOR_CLOSE}`) !== null)

    element.className = [
      element.className,
      toast.theme && `theme-${toast.theme}`,
      toast.instant && CLASS_NAME_INSTANT,
      toast.translucent && CLASS_NAME_TRANSLUCENT,
      toast.class
    ].filter(Boolean).join(' ')
    element.setAttribute(ATTRIBUTE_UPDATE_KEY, String(toast.updateKey))

    return element
  }

  _setContent(element: HTMLElement, selector: string, content: TemplateContentEntry | undefined): void {
    const target = element.querySelector(selector)!
    const resolved = execute(content, [undefined, this]) as string | Element | null | undefined

    if (!resolved) {
      target.remove()
      return
    }

    if (isElement(resolved)) {
      target.replaceChildren(resolved)
      return
    }

    if (this._config.html) {
      target.innerHTML = sanitizeByConfig(resolved, this._config)
      return
    }

    target.textContent = resolved
  }

  _remove(entry: Entry, release = true): void {
    const { toast } = entry
    const { element } = toast

    if (this._entries?.get(toast.id) !== entry) {
      return
    }

    this._entries.delete(toast.id)
    entry.stopLimit()
    EventHandler.off(element, EVENT_KEY)
    entry.stopAnnouncement()
    // A toast replaced from its own onClose is still inside Toast#hide()
    queueMicrotask(() => entry.instance.dispose())
    this._resizeObserver?.unobserve(element)
    const layout = this._layout()
    this._handFocusBack(element)
    element.remove()
    this._settle(layout)
    execute(toast.onRemove, [undefined, toast])
    if (release) {
      this._applyLimit()
    }

    EventHandler.trigger(this._element, EVENT_REMOVE, { id: toast.id })
  }

  _applyLimit(): void {
    const entries = [...this._entries.values()]
    const { limit } = this._config
    const layout = this._layout()
    let unlimited = false

    for (const [index, entry] of entries.entries()) {
      const { element } = entry.toast
      const limited = limit > 0 && index < entries.length - limit

      if (entry.leaving || limited === entry.toast.limited) {
        continue
      }

      entry.toast.limited = limited
      entry.stopLimit()

      if (limited) {
        this._handFocusBack(element)
        this._collapse(element)
        element.toggleAttribute(ATTRIBUTE_LIMITED, true)
        element.removeAttribute(ATTRIBUTE_STACK_INDEX)
        element.removeAttribute(ATTRIBUTE_STACK_HIDDEN)
        entry.stopLimit = executeAfterTransition(() => {
          const layout = this._layout()
          element.style.display = 'none'
          this._settle(layout)
        }, element)
      } else {
        element.style.translate = getComputedStyle(element).translate
        element.style.display = ''
        element.toggleAttribute(ATTRIBUTE_LIMITED, false)
        element.getBoundingClientRect()
        requestAnimationFrame(() => {
          element.style.translate = ''
        })
        unlimited = true
      }

      element.inert = limited
    }

    if (unlimited) {
      this._settle(layout)
    }

    this._layoutStack()
  }

  _shown(): Entry[] {
    return [...this._entries.values()].filter(entry => !entry.toast.limited && !entry.leaving)
  }

  _syncTimers(): void {
    const running = this._paused ? [] : this._shown().slice(this._config.stack ? -1 : 0)

    for (const entry of this._entries.values()) {
      const { _config: config } = entry.instance as unknown as { _config: ToastConfig }
      const autohide = config.delay > 0 && running.includes(entry)

      if (config.autohide !== autohide) {
        config.autohide = autohide
        entry.instance._maybeScheduleHide()
      }
    }
  }

  _layoutStack(): void {
    if (!this._element) {
      return
    }

    this._syncTimers()

    if (!this._config.stack) {
      return
    }

    const elements = this._shown().map(entry => entry.toast.element).toReversed()
    const heights = elements.map(element => this._naturalHeight(element))
    let before = 0

    for (const [index, element] of elements.entries()) {
      element.setAttribute(ATTRIBUTE_STACK_INDEX, String(index))
      element.toggleAttribute(ATTRIBUTE_STACK_HIDDEN, index >= STACK_VISIBLE)
      element.style.setProperty(PROPERTY_STACK_INDEX, String(index))
      element.style.setProperty(PROPERTY_STACK_BEFORE, `${before}px`)
      element.style.setProperty(PROPERTY_TOAST_HEIGHT, `${heights[index]}px`)
      before += heights[index]
    }

    this._element.style.setProperty(PROPERTY_STACK_COUNT, String(elements.length))
    this._element.style.setProperty(PROPERTY_STACK_FRONT_HEIGHT, `${heights[0] ?? 0}px`)
    this._element.style.setProperty(PROPERTY_STACK_HEIGHTS, `${before}px`)
  }

  _handFocusBack(element: HTMLElement): void {
    if (containsFocus(element)) {
      const active = rootActiveElement(element) as HTMLElement
      const origin = this._focusOrigin
      active.blur()
      handFocusBack(this._element, origin)
    }
  }

  _announce(entry: Entry): void {
    const { description, priority, title } = entry.toast
    const text = [title, description]
      .map(part => execute(part, [undefined, this]) as string | Element | null | undefined)
      .map(part => (isElement(part) ? part.textContent : part))
      .filter(Boolean)
      .join('. ')

    entry.stopAnnouncement()
    entry.stopAnnouncement = announce(text, { context: this._element, priority })
  }

  _cancelGlide(element: Element): void {
    for (const animation of element.getAnimations()) {
      if (animation.id === GLIDE_ID) {
        animation.cancel()
      }
    }
  }

  _rendered(): Element[] {
    return [...this._element.querySelectorAll(':scope > .toast')].filter(child => child.getClientRects().length > 0)
  }

  _naturalHeight(element: HTMLElement): number {
    const content = [...element.children].reduce((sum, child) => sum + (child as HTMLElement).offsetHeight, 0)
    return content + element.offsetHeight - element.clientHeight
  }

  _canGlide(): boolean {
    return this._element && !this._config.stack && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  }

  _layout(): Map<Element, number> {
    return new Map(this._canGlide() ? this._rendered().map(child => [child, child.getBoundingClientRect().top]) : [])
  }

  _collapse(element: HTMLElement): void {
    element.style.display = 'block'

    if (!this._canGlide()) {
      return
    }

    const siblings = this._rendered().filter(child => child !== element && child.matches(`.${CLASS_NAME_SHOW}:not([${ATTRIBUTE_LIMITED}])`))
    const visual = siblings.map(child => child.getBoundingClientRect().top)
    for (const child of siblings) {
      this._cancelGlide(child)
    }

    const layout = siblings.map(child => child.getBoundingClientRect().top)
    const { transition } = element.style
    element.style.transition = 'none'
    element.style.display = 'none'
    const target = siblings.map(child => child.getBoundingClientRect().top)
    element.style.display = 'block'
    element.getBoundingClientRect()
    element.style.transition = transition

    const duration = getTransitionDurationFromElement(element)
    for (const [index, child] of siblings.entries()) {
      this._glide(child, visual[index] - layout[index], target[index] - layout[index], duration, 'forwards')
    }
  }

  _glide(element: Element, from: number, to: number, duration: number, fill?: FillMode): void {
    if (from !== to && duration > 0) {
      element.animate(
        [{ transform: `translateY(${from}px)` }, { transform: `translateY(${to}px)` }],
        {
          duration, easing: 'ease-out', fill, id: GLIDE_ID
        }
      )
    }
  }

  _settle(layout: Map<Element, number>): void {
    for (const [child, previous] of layout) {
      this._cancelGlide(child)
      this._glide(child, previous - child.getBoundingClientRect().top, 0, getTransitionDurationFromElement(child))
    }
  }

  _settlePromise<Value>(id: string, theme: string, state: PromiseState<Value>, value: Value): void {
    if (!this._element) {
      return
    }

    this.update(id, { theme, timeout: this._config.timeout, ...this._promiseState(state, value) })
  }

  _promiseState<Value>(state: PromiseState<Value>, value?: Value): ToastOptions {
    const resolved = execute(state, [undefined, value])

    return typeof resolved === 'object' && resolved !== null && !(resolved instanceof Element) ? resolved : { description: resolved as TemplateContentEntry }
  }

  // Static
  static jQueryInterface(this: any, config: any, ...args: any[]): void {
    return jQueryDispatch(this, Toaster, config, args)
  }
}

/**
 * jQuery
 */

defineJQueryPlugin(Toaster)

export default Toaster
export type {
  PromiseOptions, ToastAction, ToastObject, ToastOptions, ToasterConfig
}
