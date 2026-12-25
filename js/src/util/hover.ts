/**
 * Tells an element that the pointer left it when the browser does not: no `mouseout` comes from
 * under the pointer once the hovered element was removed or its container was moved, and a tap keeps
 * the hover until another control is tapped. Once the pointer moves over or presses something
 * outside the element, a `mouseout` is sent from the innermost element of the last hover that it
 * still holds, or from itself. A `mouseout` the browser did send is left alone.
 *
 * @param element - The element whose hover to watch
 * @returns A function that stops watching
 */
export const watchHover = (element: Element): (() => void) => {
  const events = ['mouseout', 'mouseover', 'pointerdown']
  let hovered: EventTarget[] = []

  const follow = (event: Event) => {
    const path = event.composedPath()

    if (path.includes(element)) {
      hovered = event.type === 'mouseout' ? [] : path
      return
    }

    hovered.find(node => element.contains(node as Node))?.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }))
  }

  for (const event of events) {
    document.addEventListener(event, follow, true)
  }

  return () => {
    for (const event of events) {
      document.removeEventListener(event, follow, true)
    }
  }
}
