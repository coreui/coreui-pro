const MILLISECONDS_MULTIPLIER = 1000
const TRANSITION_END = 'transitionend'

/**
 * Read how long the first CSS transition of an element takes, its delay included.
 *
 * @param element The element whose computed transition is read.
 * @returns The duration and delay of the first transition in milliseconds, or 0 when there is none.
 */
export const getTransitionDurationFromElement = (element: Element | null): number => {
  if (!element) {
    return 0
  }

  let { transitionDuration, transitionDelay } = window.getComputedStyle(element)

  const floatTransitionDuration = Number.parseFloat(transitionDuration)
  const floatTransitionDelay = Number.parseFloat(transitionDelay)

  if (!floatTransitionDuration && !floatTransitionDelay) {
    return 0
  }

  transitionDuration = transitionDuration.split(',')[0]
  transitionDelay = transitionDelay.split(',')[0]

  return (Number.parseFloat(transitionDuration) + Number.parseFloat(transitionDelay)) * MILLISECONDS_MULTIPLIER
}

/**
 * Return the unfinished CSS transitions of an element that a wait of the given length covers.
 *
 * @param element The element whose transitions are read.
 * @param duration Without a property, only the transitions whose delay and duration add up to no more than this many milliseconds count.
 * @param transitionProperty When given, only the transitions of this property count, whatever their length.
 * @returns The transitions.
 */
export const getCoveredTransitions = (element: Element, duration: number, transitionProperty?: string): CSSTransition[] =>
  element.getAnimations().filter((animation): animation is CSSTransition =>
    animation instanceof CSSTransition &&
    animation.playState !== 'finished' &&
    (transitionProperty ?
      animation.transitionProperty === transitionProperty :
      Number(animation.effect?.getComputedTiming().endTime) <= duration)
  )

/**
 * Tell whether a `transitionend` belongs to a change made before the current wait started.
 *
 * @param element The element whose wait receives the event.
 * @param event The `transitionend` event.
 * @returns True when a transition of the event's property and pseudo-element still runs on the element.
 */
export const isStaleTransitionEnd = (element: Element, event: TransitionEvent): boolean => {
  const { propertyName, pseudoElement } = event

  return element.getAnimations({ subtree: Boolean(pseudoElement) }).some(animation =>
    animation instanceof CSSTransition &&
    animation.playState === 'running' &&
    animation.transitionProperty === propertyName &&
    (animation.effect as KeyframeEffect | null)?.target === element &&
    ((animation.effect as KeyframeEffect).pseudoElement ?? '') === pseudoElement
  )
}

/**
 * Run a callback once the transition of an element has finished.
 *
 * When the element runs transitions that a timer as long as its transition covers, the callback
 * runs once all of them have finished or been cancelled, and not before the longest of them would
 * end. In a hidden document, where transitions do not finish, that moment alone settles the wait,
 * and one second after it settles a wait whose transitions never finish. Without such transitions,
 * the callback runs on the element's own `transitionend`, except one of a property whose transition
 * still runs, which comes from an earlier change, or when the timer expires, so an element with no
 * transition (`transition: none`, reduced motion) still gets it. `transitionProperty` narrows the
 * wait to that property's transitions, whatever their length.
 *
 * @param callback The function to run.
 * @param transitionElement The element whose transition is waited for.
 * @param waitForTransition When false, the callback runs at once.
 * @param transitionProperty When given, only this property's transition is waited for.
 * @returns A function that stops the wait without running the callback.
 */
export const executeAfterTransition = (callback: () => void, transitionElement: Element, waitForTransition = true, transitionProperty?: string): (() => void) => {
  if (!waitForTransition) {
    callback()
    return () => {}
  }

  const durationPadding = 5
  const emulatedDuration = getTransitionDurationFromElement(transitionElement) + durationPadding
  const transitions = getCoveredTransitions(transitionElement, emulatedDuration, transitionProperty)
  let settled = false
  let timeout: ReturnType<typeof setTimeout>

  const handler = (event: Event): void => {
    if (event.target !== transitionElement) {
      return
    }

    if (transitionProperty && (event as TransitionEvent).propertyName !== transitionProperty) {
      return
    }

    if (isStaleTransitionEnd(transitionElement, event as TransitionEvent)) {
      return
    }

    finish()
  }

  const cancel = (): void => {
    settled = true
    clearTimeout(timeout)
    transitionElement.removeEventListener(TRANSITION_END, handler)
  }

  const finish = (): void => {
    if (settled) {
      return
    }

    cancel()
    callback()
  }

  if (transitions.length === 0) {
    transitionElement.addEventListener(TRANSITION_END, handler)
    timeout = setTimeout(finish, emulatedDuration)
    return cancel
  }

  const remaining = Math.max(...transitions.map(transition =>
    Number(transition.effect?.getComputedTiming().endTime) - Number(transition.currentTime)
  ))
  const ended = Promise.allSettled(transitions.map(transition => transition.finished))

  timeout = setTimeout(() => {
    if (document.hidden) {
      finish()
      return
    }

    ended.then(finish)
    timeout = setTimeout(finish, 1000)
  }, remaining + durationPadding)

  return cancel
}
