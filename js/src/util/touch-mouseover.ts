import EventHandler from '../dom/event-handler.js'
import { noop } from './index.js'

/**
 * Adds an empty `mouseover` listener of its own to the current children of `body` on a touch device,
 * the workaround for the broken delegation of mouse events on iOS.
 *
 * @returns A function that removes the listener from those same elements, or `noop` without touch support
 */
export const listenTouchMouseover = (): (() => void) => {
  if (!('ontouchstart' in document.documentElement)) {
    return noop
  }

  const targets = [...document.body.children]
  const listener = (): void => {}

  for (const element of targets) {
    EventHandler.on(element, 'mouseover', listener)
  }

  return () => {
    for (const element of targets) {
      EventHandler.off(element, 'mouseover', listener)
    }
  }
}
