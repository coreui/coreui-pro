import SelectorEngine from '../dom/selector-engine.js'
import { isDisabled, isVisible } from './index.js'

export { isDisabled, isVisible } from './index.js'

const FOCUS_GUARD_STYLE = 'border:0;clip:rect(0 0 0 0);height:1px;padding:0;position:fixed;width:1px;top:0;left:0'
const SELECTOR_BUTTON = 'a[href], button'
const ATTRIBUTE_FOCUS_GUARD = 'data-coreui-focus-guard'
const SELECTOR_FOCUS_GUARD = `[${ATTRIBUTE_FOCUS_GUARD}]`
const SELECTOR_TEXT_FIELD = 'input, select, textarea, [contenteditable="true"]'

/**
 * Returns the element holding the focus of the document or shadow root a node sits in. Inside a
 * shadow root that is the focused element there, where `document.activeElement` gives the host.
 *
 * @param node - The node whose document or shadow root to ask
 * @returns The focused element, or `null` when nothing there has focus or the node is detached
 */
export const rootActiveElement = (node: Node): Element | null =>
  (node.getRootNode() as Document | ShadowRoot).activeElement ?? null

/**
 * Tells whether an element, or a node inside it, holds the focus of its document or shadow root.
 *
 * @param element - The element
 * @returns `true` when the focus is on the element or inside it
 */
export const containsFocus = (element: Element | null | undefined): boolean =>
  Boolean(element?.contains(rootActiveElement(element)))

/**
 * Scrolls the page and every scroller in between just enough to show the element that holds the
 * focus inside a panel. Call it once the panel has its position; nothing moves when the element is
 * already visible or the focus is outside the panel.
 *
 * @param panel - The panel, already placed
 */
export const revealFocus = (panel: Element | null | undefined): void => {
  if (containsFocus(panel)) {
    rootActiveElement(panel!)!.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
}

/**
 * Returns the element holding the focus of a document or shadow root, followed into the open shadow
 * roots it hosts, so a focused button inside a web component is returned instead of its host.
 *
 * @param root - The document or shadow root to start from
 * @returns The deepest focused element, or `null`
 */
export const deepActiveElement = (root: Document | ShadowRoot): Element | null => {
  let active = root.activeElement

  while (active?.shadowRoot?.activeElement) {
    active = active.shadowRoot.activeElement
  }

  return active
}

/**
 * Tells whether the focus of an element's document or shadow root is inside the element, or on no
 * element at all (the body). A panel that closes in either state hands the focus back.
 *
 * @param element - The element, typically a panel about to close
 * @returns `true` when the focus is inside the element or on the body
 */
export const holdsFocusOrNone = (element: Element | null | undefined): boolean => {
  if (!element) {
    return false
  }

  const active = rootActiveElement(element) ?? document.activeElement
  return !active || active === document.body || element.contains(active)
}

/**
 * Tells whether the focus that leaves an element goes out of a composite field. The field's own open
 * panel counts as part of the field, and while it is open so do focus guards and a focus that goes to
 * no element. Switching to another window or tab does not count as leaving.
 *
 * @param field - The element that holds the parts of the field
 * @param target - The `relatedTarget` of the `focusout` (`blur` in React) event
 * @param panel - The open panel of the field, when it has one
 * @returns `true` when the user leaves the field
 */
export const isLeavingField = (field: Element, target: EventTarget | null, panel?: Element | null): boolean => {
  const next = (target ?? rootActiveElement(field)) as Element | null

  if (field.contains(next)) {
    return false
  }

  return !panel || Boolean(next && next !== document.body && !panel.contains(next) && !next.closest(SELECTOR_FOCUS_GUARD))
}

/**
 * Keeps the focus in a composite field when the user presses the mouse inside it, for its `mousedown`
 * event. A pressed button or link takes the focus, also in Safari, which does not focus them on press;
 * a press on a blank part leaves the focus where it is. Text fields and other focusable elements keep
 * the browser's own handling, and so does a press of the middle button, which scrolls the page.
 *
 * @param field - The element that holds the parts of the field
 * @param event - The `mousedown` event
 */
export const keepFocusInField = (field: Element, event: MouseEvent): void => {
  const target = event.target as Element

  if (
    event.defaultPrevented || event.button === 1 || !field.contains(target) || !containsFocus(field) || target.closest(SELECTOR_TEXT_FIELD)
  ) {
    return
  }

  const control = target.closest<HTMLElement>(`${SELECTOR_BUTTON}, [tabindex]`)
  const inside = field.contains(control)

  if (inside && !control?.matches(SELECTOR_BUTTON)) {
    return
  }

  event.preventDefault()

  if (inside) {
    control?.focus({ preventScroll: true })
  }
}

/**
 * Focuses an element only when it can take the focus: in the document, enabled and visible.
 *
 * @param element - The element to focus
 * @param options - Passed on to `focus()`, e.g. `{ preventScroll: true }`
 * @returns `true` when the element holds the focus afterwards, or when `focus()` moved the focus
 * inside it; an element that only already contained the focus does not count
 */
export const focusIfUsable = (element: HTMLElement | null | undefined, options?: FocusOptions): boolean => {
  if (!element?.isConnected || isDisabled(element) || !isVisible(element)) {
    return false
  }

  const before = rootActiveElement(element)
  element.focus(options)
  const active = rootActiveElement(element)

  return active === element || (active !== before && element.contains(active))
}

/**
 * Focuses the first of several elements that can take the focus, trying them in order with
 * `focusIfUsable`.
 *
 * @param elements - The candidates in the order to try them; empty entries are skipped
 * @param options - Passed on to `focus()`, e.g. `{ preventScroll: true }`
 * @returns The first element that holds the focus afterwards or into which `focus()` moved it, or
 * `undefined` when none did
 */
export const focusFirstUsable = (elements: (HTMLElement | null | undefined)[], options?: FocusOptions): HTMLElement | undefined =>
  elements.find((element): element is HTMLElement => focusIfUsable(element, options))

/**
 * Lists the focusable descendants of an element in document order: links with `href`, form
 * controls, `audio` and `video` with controls, the first `summary` of a `details`, elements with a
 * non-negative `tabindex` and `contenteditable` set to `""` or `"true"`, leaving out disabled and
 * hidden ones. Frames are left out, so a focus trap or menu never sends the focus into one.
 *
 * @param element - The element to search in
 * @returns The focusable descendants
 */
export const focusableChildren = (element: Element): HTMLElement[] => SelectorEngine.focusableChildren(element)

/**
 * Finds the element of an opening panel that takes the focus: the selected date, or the selected
 * option that holds the tab stop, else today when it is not disabled, in a calendar that selects
 * rows the row, else the first element with `tabindex="0"`, else the first focusable one.
 *
 * @param panel - The panel, already in the document
 * @returns The element, or `undefined` when the panel has none of them
 */
export const findPanelEntry = (panel: Element): HTMLElement | undefined => {
  const find = (selector: string): HTMLElement | null => panel.querySelector<HTMLElement>(selector)
  const today = find('[aria-current="date"]:not([aria-disabled="true"], [aria-disabled="true"] *)')

  return find(':is(.calendar-cell, .calendar-row)[tabindex="0"].selected') ??
    find(':is(.calendar-cell, .calendar-row).selected[aria-selected="true"][tabindex], [aria-selected="true"][tabindex="0"]:not(.calendar-cell):not(.calendar-row)') ??
    today?.closest<HTMLElement>('[data-coreui-selectable]') ??
    today?.closest<HTMLElement>('[tabindex]') ??
    find('[tabindex="0"]') ??
    focusableChildren(panel)[0]
}

/**
 * Keeps Tab and Shift+Tab inside the regions of a trap with a hidden, focusable guard right before
 * and right after each region. A guard reached from inside a region, or from nowhere (an iframe),
 * wraps to the neighbouring region; one reached from the page leads into its own. A region can be a
 * container of focusable elements, or a focusable element itself. Nothing else is listened to, so a
 * click or a script moves the focus wherever it points.
 *
 * @param regions - The regions in Tab order, the trapped element first
 * @returns A function that removes the guards
 */
export const guardFocus = (regions: HTMLElement[]): (() => void) => {
  const handleGuardFocus = ({ relatedTarget, target }: FocusEvent, index: number, after: boolean): void => {
    const wraps = !relatedTarget || regions.some(region => region.contains(relatedTarget as Node))
    const forward = after === wraps
    const start = index + Number(after)
    const ordered = [...regions.slice(start), ...regions.slice(0, start)]
    const stops = (forward ? ordered : ordered.toReversed()).flatMap(region => {
      const children = focusableChildren(region)
      return forward ? [region.tabIndex < 0 ? null : region, ...children, region] : [...children.toReversed(), region]
    })

    if (!focusFirstUsable(stops)) {
      (target as HTMLElement).blur()
    }
  }

  const guards = regions.flatMap((region, index) => [false, true].map(after => {
    const guard = document.createElement('span')
    guard.tabIndex = 0
    guard.setAttribute('aria-hidden', 'true')
    guard.setAttribute(ATTRIBUTE_FOCUS_GUARD, '')
    guard.style.cssText = FOCUS_GUARD_STYLE
    guard.addEventListener('focus', event => handleGuardFocus(event, index, after))
    region[after ? 'after' : 'before'](guard)
    return guard
  }))

  return () => {
    for (const guard of guards) {
      guard.remove()
    }
  }
}

/**
 * Moves the focus into an open dialog: to the element with `autofocus` inside it, else to the first
 * element `SelectorEngine.focusableChildren` finds in it, else to the dialog itself. Focus already
 * inside the dialog stays where it is.
 *
 * @param dialog - The open dialog
 */
export const focusDialog = (dialog: HTMLElement): void => {
  if (!containsFocus(dialog)) {
    focusFirstUsable([dialog.querySelector<HTMLElement>('[autofocus]'), ...SelectorEngine.focusableChildren(dialog), dialog])
  }
}

/**
 * Gives the focus back when the element holding it goes away, as a closed toast: to `origin` when it
 * can take the focus and lies in the open dialog around `scope` (anywhere when there is none), else
 * into that dialog as `focusDialog` does, leaving `scope` out. Outside a dialog, with no usable
 * origin, the focus is left alone.
 *
 * @param scope - An element that stays, where the gone element was shown
 * @param origin - Where the focus came from before it entered `scope`
 */
export const handFocusBack = (scope: Element, origin: HTMLElement | null | undefined): void => {
  const dialog = scope.closest<HTMLElement>('dialog[open]')

  if (!((!dialog || dialog.contains(origin ?? null)) && focusIfUsable(origin, { preventScroll: true })) && dialog) {
    focusFirstUsable([dialog.querySelector<HTMLElement>('[autofocus]'), ...focusableChildren(dialog), dialog].filter(element => !scope.contains(element)))
  }
}

/**
 * Focuses an element that need not be focusable. One without a `tabindex` gets `tabindex="-1"`
 * for as long as it holds the focus, and loses it again when the focus leaves.
 *
 * @param element - The element to focus
 */
export const focusWithTemporaryTabindex = (element: HTMLElement): void => {
  if (element.hasAttribute('tabindex')) {
    element.focus()
    return
  }

  const release = () => {
    if (rootActiveElement(element) !== element) {
      element.removeEventListener('blur', release)
      element.removeAttribute('tabindex')
    }
  }

  element.setAttribute('tabindex', '-1')
  element.addEventListener('blur', release)
  element.focus()
  release()
}
