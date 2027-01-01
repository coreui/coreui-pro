import { containsFocus, rootActiveElement } from './focus.js'

const SELECTOR_CONTROL = 'a[href], button, input, select, textarea, summary, [tabindex], [contenteditable="true"]'

let listening = false
let pressPath: EventTarget[] | null = null
let lastPressed: Element | null = null
let clicked: Element | null = null
let releaseTarget: EventTarget | null = null
let pressPoints: PointerEvent[] = []
const clickPresses = new WeakMap<Event, EventTarget[]>()
const clickReleases = new WeakMap<Event, EventTarget>()
const clickPoints = new WeakMap<Event, PointerEvent[]>()

/**
 * Returns the first link, button, form field or element with `tabindex` on an event path.
 *
 * @param path - The composed path of the event, from the target up
 * @returns The control, or `null` when the path holds none
 */
const controlIn = (path: EventTarget[]): Element | null =>
  (path.find(target => target instanceof Element && target.matches(SELECTOR_CONTROL)) as Element | undefined) ?? null

/**
 * Tells whether the focus is on the body or nowhere.
 *
 * @returns `true` when no element other than the body holds the focus
 */
const focusIsLoose = (): boolean => !document.activeElement || document.activeElement === document.body

/**
 * Forgets a press that no click has taken yet, so that only presses made from now on count.
 */
export const forgetPress = (): void => {
  pressPath = null
}

/**
 * Starts recording where left-button presses begin and end, so that a later `click` can tell where
 * its own press started and was released. Recording starts on the first call and stays on for the
 * page.
 */
export const trackPress = (): void => {
  if (listening) {
    return
  }

  listening = true
  document.addEventListener('pointerdown', event => {
    pressPath = event.button === 0 ? event.composedPath() : null
    releaseTarget = null
    pressPoints = [event]
    lastPressed = controlIn(pressPath ?? [])
  }, true)
  document.addEventListener('pointerup', event => {
    releaseTarget = event.button === 0 ? event.composedPath()[0] : null
    pressPoints[1] = event
  }, true)
  document.addEventListener('click', event => {
    const path = event.composedPath()

    clicked = focusIsLoose() || path.includes(document.activeElement!) ? controlIn(path) : null

    if (pressPath?.includes(path[0])) {
      clickPresses.set(event, pressPath)
      clickPoints.set(event, pressPoints)

      if (releaseTarget) {
        clickReleases.set(event, releaseTarget)
      }
    }

    pressPath = null
  }, true)
  document.addEventListener('keydown', event => {
    lastPressed = null

    if (event.key === 'Enter' || event.key === ' ') {
      forgetPress()
    }
  }, true)
  document.addEventListener('focusin', () => {
    clicked = null
  }, true)
  document.addEventListener('contextmenu', forgetPress, true)
  document.addEventListener('pointercancel', forgetPress, true)
}

/**
 * Returns the composed path of the press that produced a `click`: the left-button `pointerdown`
 * that the click is the first click after, when the click lands on that press's path (on the
 * pressed element or on an ancestor of it, where a drag sends its click). A click with no press of
 * its own (keyboard, assistive technology, `element.click()`) has none.
 *
 * @param event - The `click` event
 * @returns The path of the press, or `null` when the click has no press of its own
 */
export const pressPathOf = (event: Event): EventTarget[] | null =>
  clickPresses.get(event) ?? null

/**
 * Tells whether a `click` came from a press that started and was released on an element itself,
 * not on something inside it, or from no press of its own (keyboard, assistive technology,
 * `element.click()`). A drag from the inside of a dialog to its `::backdrop`, or back, sends its
 * click to the dialog, and this tells it apart from a click on the backdrop. A press the document
 * cannot follow into the element, inside a closed shadow root, counts.
 *
 * @param event - The `click` event
 * @param element - The element the press has to start and end on
 * @returns `false` when the click's press started or was released somewhere else, or was not
 * released at all
 */
export const isPressOn = (event: Event, element: Element): boolean => {
  const press = pressPathOf(event)

  return !press || !press.includes(element) || (press[0] === element && clickReleases.get(event) === element)
}

/**
 * Tells whether a `click` on a modal dialog belongs to its `::backdrop`: the press started and was
 * released on the dialog itself (see `isPressOn`), and both points lie outside the dialog's border
 * box. A click with no press of its own is judged by its own point. A press inside the box, on the
 * dialog's border or on a gap between its parts, and the click a screen reader sends to the middle
 * of the dialog, do not count.
 *
 * @param event - The `click` event, whose target is the dialog
 * @param dialog - The dialog element
 * @returns `true` when the click belongs to the backdrop
 */
export const isBackdropClick = (event: MouseEvent, dialog: Element): boolean => {
  const { bottom, left, right, top } = dialog.getBoundingClientRect()

  return isPressOn(event, dialog) && (clickPoints.get(event) ?? [event]).every(({ clientX: x, clientY: y }) =>
    x < left || x >= right || y < top || y >= bottom
  )
}

/**
 * Returns the control the last left-button press started in (the element itself or its closest
 * link, button, form field or element with `tabindex`, across shadow roots), until a key is
 * pressed. It tells which control a click activated where the browser does not focus it
 * (Safari, buttons).
 *
 * @returns The pressed control, or `null` when a key came after the last press, the press was on
 * no control or nothing was pressed
 */
export const lastPressedElement = (): Element | null => lastPressed

/**
 * Reads whether an element that starts to close holds the focus, for a question asked once it has
 * left the screen. The browser drops the focus of an element the stylesheet hides, and that still
 * counts as held; a focus dropped after a press made in between outside the element, such as a click
 * on the page, does not.
 *
 * @param element - The element that starts to close
 * @returns A function that tells, just before the element closes, whether it held the focus until then
 */
export const trackHeldFocus = (element: Element): () => boolean => {
  const held = containsFocus(element)
  const press = pressPoints

  return () => containsFocus(element) || (held && (press === pressPoints || element.contains(pressPoints[0].target as Node)))
}

/**
 * Returns the element holding the focus of the document or shadow root a node sits in or, when the
 * document's focus is on the body or nowhere, the control the last click went to, until the focus
 * moves anywhere, as the host in the node's tree when the control sits in a shadow root. Browsers
 * that focus a clicked control would have that control focused; it stands for the focus where the
 * browser does not focus it (Safari, buttons).
 *
 * @param node - The node whose document or shadow root to ask
 * @returns The focused element, the clicked control, or `null`
 */
export const activeOrClickedElement = (node: Node): Element | null => {
  const active = rootActiveElement(node)

  if (!focusIsLoose()) {
    return active
  }

  let control = clicked

  while (control && control.getRootNode() !== node.getRootNode()) {
    control = (control.getRootNode() as ShadowRoot).host ?? null
  }

  return control ?? active
}
