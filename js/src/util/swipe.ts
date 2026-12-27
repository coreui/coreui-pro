const EVENTS = ['pointerdown', 'pointerup', 'pointercancel'] as const
const SELECTOR_FIELD = 'input, select, textarea, [contenteditable="true"]'
const SWIPE_DISTANCE = 40

/**
 * Watches for a swipe that dismisses a panel: a finger moves the panel's header at least 40 pixels
 * toward the edge the panel came from, and further in that direction than across it. The placement
 * class names the edge (`drawer-start`, `drawer-end`, `drawer-top`, `drawer-bottom`); a
 * `drawer-fullscreen` panel comes from the bottom whatever its placement. A second finger ends the
 * swipe. A press on a form field, or one a control in the header took with `preventDefault()`, does
 * not count, and neither does a drag on a zoomed page, where one finger looks around.
 *
 * @param panel - The panel, a `<dialog>`
 * @param name - The class prefix of the panel's component, such as `drawer`
 * @param onSwipe - Called when the finger is lifted
 * @returns A function that stops watching
 */
export const watchDismissSwipe = (panel: HTMLElement, name: string, onSwipe: () => void): (() => void) => {
  let start: PointerEvent | null = null

  const comesFrom = (edge: string) => panel.classList.contains(`${name}-${edge}`)

  const isTowardEdge = (x: number, y: number) => {
    const inline = panel.matches(':dir(rtl)') ? -x : x
    const down = comesFrom('fullscreen') || comesFrom('bottom')
    const vertical = down || comesFrom('top')
    const distance = vertical ?
      (down ? y : -y) :
      (comesFrom('end') ? inline : -inline)

    return distance >= SWIPE_DISTANCE && distance > Math.abs(vertical ? x : y)
  }

  const follow = (event: PointerEvent) => {
    const target = event.target as Element

    if (event.type === 'pointerup' && start && !start.defaultPrevented &&
      (window.visualViewport?.scale ?? 1) <= 1 &&
      isTowardEdge(event.clientX - start.clientX, event.clientY - start.clientY)
    ) {
      onSwipe()
    }

    start = event.type === 'pointerdown' &&
      event.isPrimary &&
      event.pointerType === 'touch' &&
      !target.closest(SELECTOR_FIELD) &&
      target.closest(`.${name}-header`)?.closest('dialog') === panel ?
      event :
      null
  }

  const controller = new AbortController()

  for (const type of EVENTS) {
    panel.addEventListener(type, follow, { signal: controller.signal })
  }

  return () => controller.abort()
}
