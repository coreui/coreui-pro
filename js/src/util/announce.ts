import { deepActiveElement } from './focus.js'

export type AnnouncePriority = 'high' | 'normal'

export type AnnounceOptions = {
  context?: Element | null
  priority?: AnnouncePriority
  timeout?: number
}

type Moment = [time: number, clock: () => number]

type Message = {
  context: Element | null
  node: HTMLElement
  page: HTMLElement | null
  priority: AnnouncePriority
  timeout: number
}

const ATTRIBUTE = 'data-coreui-live-announcer'
const CLASS_NAME_HIDING = 'hiding'
const CLOSE_DELAY = 500
const FIRST_MESSAGE_DELAY = 100
const RECENT_TEXTS = 12
const SETTLE_DELAY = 500

const VISUALLY_HIDDEN: Partial<CSSStyleDeclaration> = {
  border: '0',
  clipPath: 'inset(50%)',
  height: '1px',
  margin: '-1px',
  overflow: 'hidden',
  padding: '0',
  position: 'absolute',
  whiteSpace: 'nowrap',
  width: '1px'
}

const readyAt = new WeakMap<Element, Moment>()
const recentTexts = new WeakMap<Element, string[]>()
const pending = new Set<Message>()
let heldUntil: Moment = [0, performance.now]

/**
 * Tells whether an element is an open modal dialog: a native dialog opened with `showModal()`, or
 * a shown element with `aria-modal="true"`, such as a picker panel that traps focus, until it
 * turns inert, as a panel that is closing does.
 *
 * @param element - The element to check
 * @returns `true` when the rest of the page is inert or hidden behind the element
 */
const isModal = (element: Element): boolean => {
  if (element.matches('dialog[open]')) {
    return element.matches(':modal')
  }

  return element.matches('[aria-modal="true"]') && element.isConnected && !element.closest('[inert]') &&
    element.checkVisibility()
}

/**
 * Finds the closest element that passes a test, starting at an element and going up through the
 * slots it is assigned to and the shadow roots it sits in.
 *
 * @param element - The element to start from
 * @param test - Tells whether an element is the one wanted
 * @returns The closest element that passes, or `null` when there is none
 */
const closestAcross = (element: Element | null, test: (node: Element) => boolean): HTMLElement | null => {
  let node = element

  while (node && !test(node)) {
    node = node.assignedSlot ?? node.parentElement ?? (node.getRootNode() as ShadowRoot).host
  }

  return node as HTMLElement | null
}

/**
 * Finds the modal dialog the rest of the page is inert behind: the one holding focus, then the
 * one around `context`, then the last one open in the document.
 *
 * @param context - The element the message comes from, if any
 * @returns The modal dialog to announce in, or `undefined` when none is open
 */
const getModal = (context: Element | null): HTMLElement | undefined => {
  const focused = deepActiveElement(document)
  const modals = [...document.querySelectorAll<HTMLElement>('dialog[open], [aria-modal="true"]')].filter(isModal)

  return closestAcross(focused, isModal) ?? closestAcross(context, isModal) ?? modals.at(-1)
}

/**
 * Reads a stored time when it was taken on the clock in use now. A time from another clock, such
 * as a test's fake timers, counts as long past.
 *
 * @param moment - The ready time of a region or the end of the hold
 * @returns The time on the `performance.now()` clock, `0` when it was taken on another one
 */
const readTime = ([time, clock]: Moment): number => (clock === performance.now ? time : 0)

/**
 * Tells when a moment some milliseconds from now comes, on the clock in use now.
 *
 * @param delay - The time (ms) from now
 * @returns The time with the clock it was read from
 */
const getMoment = (delay: number): Moment => [performance.now() + delay, performance.now]

/**
 * Adds the assertive and the polite live region to a host. Regions in a dialog leave with it when
 * it closes.
 *
 * @param host - `document.body` or an open modal dialog
 * @returns The element holding both regions
 */
const createAnnouncer = (host: HTMLElement): HTMLElement => {
  const announcer = document.createElement('div')
  announcer.setAttribute(ATTRIBUTE, '')
  Object.assign(announcer.style, VISUALLY_HIDDEN)

  for (const live of ['assertive', 'polite']) {
    const region = document.createElement('div')
    region.setAttribute('role', 'log')
    region.setAttribute('aria-live', live)
    region.setAttribute('aria-relevant', 'additions')
    announcer.append(region)
  }

  if (host === document.body) {
    host.prepend(announcer)
  } else {
    const onClose = (event: Event): void => {
      if (event.target === host && !(host as HTMLDialogElement).open) {
        announcer.remove()
        host.removeEventListener('close', onClose)
      }
    }

    host.append(announcer)
    host.addEventListener('close', onClose)
  }

  return announcer
}

/**
 * Returns the live regions a host carries, creating them when it has none. Regions this copy of
 * the util has not seen yet count as new.
 *
 * @param host - `document.body` or an open modal dialog
 * @returns The element holding the assertive and the polite region
 */
const getAnnouncer = (host: HTMLElement): HTMLElement => {
  const announcer = host.querySelector<HTMLElement>(`:scope > [${ATTRIBUTE}]`) ?? createAnnouncer(host)

  if (!readyAt.has(announcer)) {
    readyAt.set(announcer, getMoment(FIRST_MESSAGE_DELAY))
  }

  return announcer
}

/**
 * Holds every message for `delay` ms, those waiting and those sent meanwhile, for the page and for any
 * modal dialog. The dialog components of every edition call it right after they open a modal
 * dialog and right after they close their dialog, before their `hidden` event: screen readers read
 * the new dialog, or the page coming back, at that moment and drop a message added then.
 * The date pickers call it after a pick that closes their panel, for the same reason.
 * LoadingButton holds for 100 ms when it starts loading, so the messages of that click go out with
 * its own. A hold never shortens one already running.
 *
 * @param delay - How long (ms) to hold, 500 by default
 */
export const holdAnnouncements = (delay: number = CLOSE_DELAY): void => {
  heldUntil = getMoment(Math.max(delay, readTime(heldUntil) - performance.now()))
}

/**
 * Adds the waiting messages to the regions of the page or of the modal dialog open at that moment,
 * those with priority `'high'` first and the rest in the order they came in. When one of them is
 * `'high'`, all the messages for that page or dialog go to its assertive region, since VoiceOver in
 * Safari read only one of two regions changed together. The queue holds while that dialog, or the
 * dialog holding focus, plays its closing transition, for 500 ms after a dialog component opens
 * a modal dialog or closes its dialog, for 100 ms after a LoadingButton starts loading, and while
 * a region is younger than 100 ms. A message that waited for page regions removed since is dropped
 * with them, and the whole queue once there is no document, as when a test environment tears down.
 */
const flush = (): void => {
  if (typeof document === 'undefined') {
    pending.clear()
    return
  }

  const sent: [Message, HTMLElement][] = []

  for (const message of pending) {
    const { context, page } = message

    if (page && !page.isConnected) {
      pending.delete(message)
      continue
    }

    const modal = getModal(context)

    if (modal?.classList.contains(CLASS_NAME_HIDING) || closestAcross(deepActiveElement(document), node => node.matches(`dialog.${CLASS_NAME_HIDING}`))) {
      setTimeout(flush, CLOSE_DELAY)
      break
    }

    const host = modal ?? document.body
    const announcer = getAnnouncer(host)
    const wait = Math.max(readTime(heldUntil), readTime(readyAt.get(announcer)!)) - performance.now()

    if (wait > 0) {
      setTimeout(flush, wait)
      break
    }

    pending.delete(message)
    sent.push([message, announcer])
  }

  const high = sent.filter(([{ priority }]) => priority === 'high')
  const loud = new Set(high.map(([, announcer]) => announcer))

  for (const [{ node, timeout }, announcer] of new Set([...high, ...sent])) {
    const region = announcer.querySelector(`[aria-live="${loud.has(announcer) ? 'assertive' : 'polite'}"]`)!
    const recent = recentTexts.get(region) ?? []

    while (recent.includes(node.textContent!)) {
      node.textContent += '\u00A0'
    }

    recentTexts.set(region, [node.textContent!, ...recent].slice(0, RECENT_TEXTS))
    region.append(node)

    if (timeout > 0 && Number.isFinite(timeout)) {
      setTimeout(() => node.remove(), timeout)
    }
  }
}

/**
 * Reads a message to screen reader users. The message goes to a visually hidden live region at
 * the start of the page or, while a modal dialog leaves the rest of the page inert, to one inside
 * that dialog, native or marked with `aria-modal="true"`. The region is picked when the message is
 * added: one task after the call, once a new region is 100 ms old, 500 ms after a dialog
 * component has opened a modal dialog or closed its dialog, and 100 ms after a LoadingButton has
 * started loading. Messages are added in the order of the calls, those with
 * priority `'high'` first among the ones the queue adds together, which then all go to the
 * assertive region. Each call adds a new one. A text among the last twelve sent to that region gets
 * no-break spaces at its end until it differs from them, since VoiceOver in Chrome skips a text it
 * has read there in one of the last two messages, each of them a group of texts added together.
 *
 * @param message - The text to read
 * @param options - `priority` is `'normal'` (default, the polite region) or `'high'` (the
 *   assertive one), as in `ariaNotify()`; `timeout` how long (ms) the message stays once added,
 *   7000 by default and `0` to keep it; `context` the element the message comes from, which tells
 *   a modal dialog it sits in
 * @returns A function that removes the message, or cancels it before it is added
 */
export const announce = (message: string, { context = null, priority = 'normal', timeout = 7000 }: AnnounceOptions = {}): (() => void) => {
  if (typeof document === 'undefined' || !document.body || !message) {
    return () => {}
  }

  const node = document.createElement('div')
  node.textContent = message
  const modal = getModal(context)
  const host = modal && !modal.classList.contains(CLASS_NAME_HIDING) ? modal : document.body
  const announcer = getAnnouncer(host)

  const entry: Message = {
    context, node, page: host === document.body ? announcer : null, priority, timeout
  }

  pending.add(entry)
  setTimeout(flush, Math.max(0, readTime(readyAt.get(announcer)!) - performance.now()))

  return () => {
    pending.delete(entry)
    node.remove()
  }
}

/**
 * Reads a message once it has held true for 500 ms, for a state that often lasts only a moment,
 * such as a list that is empty until its options arrive. Waiting also keeps the message clear of the
 * key press or the focus change that brought the state about.
 *
 * @param message - The text to read
 * @param options - The options of `announce()`
 * @returns A function that removes the message, or cancels it while it waits
 */
export const announceLater = (message: string, options?: AnnounceOptions): (() => void) => {
  let cancel: (() => void) | undefined
  const timer = setTimeout(() => {
    cancel = announce(message, options)
  }, SETTLE_DELAY)

  return () => {
    clearTimeout(timer)
    cancel?.()
  }
}
