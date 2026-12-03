export type RangeBounds = {
  max: number
  min: number
}

export type RangeGrid = {
  distance: number
  max: number
  min: number
  step: number | 'any'
}

export type RangePile = {
  first: number
  from: number
  last: number
  to: number
}

export type RangeTick = number | string | { class?: string | string[], label?: string, style?: Record<string, string>, value?: number }

export type RangeTickPoint = {
  class?: string | string[]
  label: string
  ratio: number
  style?: Record<string, string>
  value: number
}

export type RangeTickPosition = {
  index: number
  ratio: number
  value: number
}

const TOLERANCE = 1e-9

/**
 * Counts the decimal places of a number, including those written in exponent notation.
 *
 * @param number - The number to read
 * @returns The number of decimal places, `0` for an integer
 */
const getDecimals = (number: number): number => {
  const [mantissa, exponent = '0'] = `${number}`.split('e')

  return Math.max(0, (mantissa.split('.')[1] || '').length - Number(exponent))
}

/**
 * Moves a value onto a step grid that starts at `min`, counted in decimals like the browser.
 *
 * @param value - The value to move
 * @param min - The start of the grid
 * @param step - The step, or `'any'` to keep the value off any grid, rounded to 15 significant digits
 * @param round - `Math.ceil`, `Math.floor` or `Math.round`, picking the step to land on
 * @returns The value on the grid
 */
const snapToGrid = (value: number, min: number, step: number | 'any', round: (steps: number) => number): number => {
  if (step === 'any') {
    return Number(value.toPrecision(15))
  }

  const size = step > 0 ? step : 1
  const steps = round(Number(((value - min) / size).toFixed(9)))

  return Number((min + (steps * size)).toFixed(Math.max(getDecimals(size), getDecimals(min))))
}

/**
 * Builds the tick marks of a range: a grid whose tracks are the gaps between the ticks, so every
 * tick lands on a grid line, with a tick per point and its label beneath. A vertical range lays
 * the ticks out in rows from the bottom.
 *
 * @param points - The ticks, sorted along the track
 * @param vertical - Whether the range stands up
 * @returns The `.form-range-ticks` element, hidden from assistive technology
 */
export const createTicks = (points: RangeTickPoint[], vertical: boolean): HTMLElement => {
  const ticks = document.createElement('div')
  ticks.className = 'form-range-ticks'
  ticks.setAttribute('aria-hidden', 'true')

  const stops = [0, ...points.map(point => point.ratio), 1]
  const tracks = stops.slice(1).map((stop, index) => `${stop - stops[index]}fr`)

  if (vertical) {
    ticks.style.gridTemplateRows = tracks.toReversed().join(' ')
  } else {
    ticks.style.gridTemplateColumns = tracks.join(' ')
  }

  for (const [index, point] of points.entries()) {
    const tick = document.createElement('span')
    tick.className = 'form-range-tick'
    tick.classList.toggle('form-range-tick-start', point.ratio === 0)
    tick.classList.toggle('form-range-tick-end', point.ratio === 1)
    tick.setAttribute('data-coreui-value', `${point.value}`)

    if (vertical) {
      tick.style.gridRowStart = `${points.length - index + 1}`
    } else {
      tick.style.gridColumnStart = `${index + 2}`
    }

    if (point.class) {
      tick.classList.add(...[point.class].flat().flatMap(name => name.split(' ')).filter(Boolean))
    }

    if (point.style && typeof point.style === 'object') {
      Object.assign(tick.style, point.style)
    }

    if (point.label) {
      const label = document.createElement('span')
      label.className = 'form-range-tick-label'
      label.textContent = point.label
      tick.append(label)
    }

    ticks.append(tick)
  }

  return ticks
}

/**
 * Builds a value tooltip with the markup of the tooltip component, so it takes its look and
 * tokens. The arrow and the body are blocks, because `.tooltip-inner` has no `display` rule.
 *
 * @param placement - The placement class, such as `bs-tooltip-top`
 * @param tooltipClass - Extra classes, space separated
 * @param always - Whether the tooltip shows at all times
 * @returns The `.form-range-tooltip` element, hidden from assistive technology
 */
export const createTooltip = (placement: string, tooltipClass: string, always: boolean): HTMLElement => {
  const tooltip = document.createElement('div')
  tooltip.className = `form-range-tooltip tooltip ${placement}`
  tooltip.classList.toggle('show', always)
  tooltip.classList.add(...tooltipClass.split(' ').filter(Boolean))
  tooltip.setAttribute('aria-hidden', 'true')

  const arrow = document.createElement('div')
  arrow.className = 'tooltip-arrow'
  const inner = document.createElement('div')
  inner.className = 'tooltip-inner'
  tooltip.append(arrow, inner)

  return tooltip
}

/**
 * Measures how far a press lands from the centre of a thumb, so a drag keeps the thumb under the
 * pointer where it was grabbed instead of jumping its centre there.
 *
 * @param point - The press, such as a `PointerEvent`
 * @param point.clientX - The horizontal position in the viewport
 * @param point.clientY - The vertical position in the viewport
 * @param rect - The content box of the track, see `getTrackRect`
 * @param thumb - The thumb and its slider
 * @param thumb.ratio - Where the thumb sits, from `0` at `min` to `1` at `max`
 * @param thumb.rtl - Whether a horizontal value grows from the right
 * @param thumb.size - The width of the thumb in pixels
 * @param thumb.vertical - Whether the value grows from the bottom
 * @returns The offset in pixels along the track, `0` across it
 */
export const getGrabOffset = (
  point: { clientX: number, clientY: number },
  rect: DOMRect,
  thumb: { ratio: number, rtl: boolean, size: number, vertical: boolean }
): { x: number, y: number } => {
  const {
    ratio, rtl, size, vertical
  } = thumb
  const along = (size / 2) + (ratio * ((vertical ? rect.height : rect.width) - size))

  if (vertical) {
    return { x: 0, y: point.clientY - (rect.bottom - along) }
  }

  return { x: point.clientX - (rtl ? rect.right - along : rect.left + along), y: 0 }
}

/**
 * Reads the `min` and `max` of a range input, with the values the browser uses when they are missing.
 *
 * @param input - The range input
 * @returns The bounds, `0` for a missing `min` and `100` for a missing `max`
 */
export const getInputBounds = (input: HTMLInputElement): RangeBounds => ({
  max: input.max === '' ? 100 : Number.parseFloat(input.max),
  min: input.min === '' ? 0 : Number.parseFloat(input.min)
})

/**
 * Computes the value a key gives a slider thumb: the arrows move it by a step, Page Up and Page
 * Down by a tenth of the range on the step grid and at least a step, Home and End to its bounds.
 * Right and Up raise the value, Left and Down lower it, and a right-to-left slider swaps Left and Right.
 *
 * @param key - The `key` of the keyboard event
 * @param value - The value of the thumb
 * @param thumb - What the thumb may do
 * @param thumb.bounds - The lowest and highest value the thumb may take
 * @param thumb.rtl - Whether Left raises the value
 * @param thumb.span - The span of the whole slider, `max - min`
 * @param thumb.step - The step as a number, see `getStepSize`
 * @returns The value to move to, unclamped, or `null` for a key that does not move a thumb
 */
export const getKeyValue = (key: string, value: number, thumb: { bounds: RangeBounds, rtl: boolean, span: number, step: number }): number | null => {
  const {
    bounds, rtl, span, step
  } = thumb
  const page = Math.max(Math.round(span / 10 / step) * step, step)
  const values: Record<string, number> = {
    ArrowDown: value - step,
    ArrowLeft: rtl ? value + step : value - step,
    ArrowRight: rtl ? value - step : value + step,
    ArrowUp: value + step,
    End: bounds.max,
    Home: bounds.min,
    PageDown: value - page,
    PageUp: value + page
  }

  return Object.hasOwn(values, key) ? values[key] : null
}

/**
 * Finds the thumb a press on the track should move: the first one below its value, the last one
 * above it, and otherwise the closest, with a tie going to the thumb on the side of the press.
 *
 * @param ratios - Where the thumbs sit, in order, each from `0` at `min` to `1` at `max`
 * @param ratio - The pressed position, from `0` at `min` to `1` at `max`
 * @returns The index of the thumb to move, or `-1` without thumbs
 */
export const getNearestIndex = (ratios: number[], ratio: number): number => {
  if (ratios.length === 0) {
    return -1
  }

  if (ratio <= ratios[0]) {
    return 0
  }

  if (ratio >= ratios.at(-1)!) {
    return ratios.length - 1
  }

  const distances = ratios.map(value => Math.abs(value - ratio))
  const closest = Math.min(...distances)
  const first = distances.indexOf(closest)

  return ratio < ratios[first] ? first : distances.lastIndexOf(closest)
}

/**
 * Finds the thumbs that lie on the pressed one, too close to tell apart, and the spot they cover,
 * so a drag that a neighbour stops can go on with the thumb at the end of them until it leaves.
 *
 * @param ratios - Where the thumbs sit, in order, each from `0` at `min` to `1` at `max`
 * @param index - The pressed thumb
 * @param size - The width of a thumb as a part of the way it travels
 * @returns The first and the last of these thumbs, both `index` when it lies clear, and the ratios the spot runs `from` and `to`
 */
export const getPile = (ratios: number[], index: number, size: number): RangePile => {
  const reach = size / 4
  const isCovered = (ratio: number): boolean => Math.abs(ratio - ratios[index]) <= reach
  const first = ratios.findIndex(isCovered)
  const last = ratios.findLastIndex(isCovered)

  return {
    first, from: ratios[first] - reach, last, to: ratios[last] + reach
  }
}

/**
 * Reads where a range input's value sits on its track.
 *
 * @param input - The range input
 * @returns The value as a ratio from `0` at `min` to `1` at `max`, `0` when the span is empty
 */
export const getRatio = (input: HTMLInputElement): number => {
  const { max, min } = getInputBounds(input)
  const span = max - min

  return span > 0 ? (Number.parseFloat(input.value) - min) / span : 0
}

/**
 * Maps a pointer position to a ratio of the track, measured between the centres of the thumb
 * at either end, the way the browser places the thumb.
 *
 * @param point - The pointer position, such as a `PointerEvent`
 * @param point.clientX - The horizontal position in the viewport
 * @param point.clientY - The vertical position in the viewport
 * @param rect - The bounding box of the track
 * @param thumb - The width of the thumb in pixels
 * @param vertical - Whether the value grows from the bottom
 * @param rtl - Whether a horizontal value grows from the right
 * @returns The ratio from `0` at `min` to `1` at `max`, clamped to the track
 */
export const getRatioAt = (
  point: { clientX: number, clientY: number },
  rect: DOMRect,
  thumb: number,
  vertical: boolean,
  rtl: boolean
): number => {
  const length = (vertical ? rect.height : rect.width) - thumb
  const offset = vertical ?
    rect.bottom - point.clientY :
    (rtl ? rect.right - point.clientX : point.clientX - rect.left)

  return length > 0 ? Math.min(Math.max((offset - (thumb / 2)) / length, 0), 1) : 0
}

/**
 * Orders overlapping thumbs so the one that can still move stays on top: a thumb past the
 * middle of the track goes above the thumbs after it, and one before the middle above those
 * before it.
 *
 * @param ratio - Where the thumb sits, from `0` to `1`
 * @param index - The position of the thumb among the thumbs
 * @param total - The number of thumbs
 * @returns The `z-index` of the thumb
 */
export const getStackOrder = (ratio: number, index: number, total: number): number =>
  ratio > 0.5 ? total - index : index + 1

/**
 * Reads the step of a range input, with `step="any"` counted as a hundredth of the span.
 *
 * @param input - The range input
 * @returns The step as a number, `1` when the attribute is missing, invalid or not above 0
 */
export const getStep = (input: HTMLInputElement): number => {
  const { max, min } = getInputBounds(input)

  return getStepSize(input.step, min, max)
}

/**
 * Reads a step as the distance a key moves a thumb, with `'any'` counted as a hundredth of the span.
 *
 * @param step - The step as given: a number, a numeric string or `'any'`
 * @param min - The lowest value of the range
 * @param max - The highest value of the range
 * @returns The step as a number, `1` when it is missing, invalid or not above 0
 */
export const getStepSize = (step: number | string, min: number, max: number): number => {
  if (step === 'any') {
    return (max - min) / 100
  }

  const size = Number.parseFloat(`${step}`)
  return size > 0 ? size : 1
}

/**
 * Computes the bounds of a slider thumb from its neighbours: at least `distance` above the thumb
 * before it and below the thumb after it, on the step grid of the slider, so a native input
 * with these bounds steps on the same grid. The first thumb starts at `min`, the last one ends at
 * the last step at or below `max`.
 *
 * @param values - The values of the thumbs, in order
 * @param index - The thumb to bound
 * @param grid - The `min`, `max`, `step` and `distance` of the slider
 * @returns The lowest and highest value the thumb may take
 */
export const getThumbBounds = (values: number[], index: number, grid: RangeGrid): RangeBounds => {
  const { distance, min, step } = grid
  const top = snapToGrid(Math.max(grid.max, min), min, step, Math.floor)

  return {
    max: index < values.length - 1 ? Math.max(Math.min(snapToGrid(values[index + 1] - distance, min, step, Math.floor), top), min) : top,
    min: index > 0 ? Math.min(Math.max(snapToGrid(values[index - 1] + distance, min, step, Math.ceil), min), top) : min
  }
}

/**
 * Measures the thumb width of a range by laying out a hidden probe that reads
 * `--cui-range-thumb-width`, which may be set in any unit.
 *
 * @param element - The element the token resolves on, usually the `.form-range` wrapper
 * @returns The width of the thumb in pixels
 */
export const getThumbSize = (element: HTMLElement): number => {
  const probe = document.createElement('div')
  probe.style.cssText = 'position: absolute; visibility: hidden; width: var(--cui-range-thumb-width);'
  element.append(probe)
  const { width } = probe.getBoundingClientRect()
  probe.remove()

  return width
}

/**
 * Finds the label of the tick a value sits on, within half a step of it.
 *
 * @param points - The ticks of the range
 * @param value - The value of the thumb
 * @param step - The step of the input
 * @returns The label, or `null` when the value sits on no labelled tick
 */
export const getTickLabel = (points: RangeTickPoint[], value: number, step: number): string | null =>
  points.find(point => point.label && Math.abs(point.value - value) < (step / 2) + TOLERANCE)?.label ?? null

/**
 * Reads the tick marks of a range from the `ticks` option and from a linked `<datalist>`, whose
 * options become ticks at their values with their labels.
 *
 * @param bounds - The `min` and `max` of the range, which place the ticks
 * @param ticks - The ticks option: numbers, labels or objects with `value`, `label`, `class` and `style`
 * @param list - The id of a datalist, or `null` without one
 * @returns The ticks sorted along the track
 */
export const getTickPoints = ({ max, min }: RangeBounds, ticks: RangeTick[] | boolean | string, list: string | null): RangeTickPoint[] => {
  const points: RangeTickPoint[] = []

  if (Array.isArray(ticks)) {
    for (const { index, ratio, value } of getTickPositions(min, max, ticks)) {
      const tick = ticks[index]
      const options = typeof tick === 'object' && tick !== null ? tick : undefined

      points.push({
        class: options?.class,
        label: typeof tick === 'string' ? tick : (options?.label ?? ''),
        ratio,
        style: options?.style,
        value
      })
    }
  }

  const datalist = list ? document.getElementById(list) : null

  if (datalist) {
    const options = [...datalist.querySelectorAll('option')]

    for (const { index, ratio, value } of getTickPositions(min, max, options.map(option => Number.parseFloat(option.value)))) {
      points.push({ label: options[index].label, ratio, value })
    }
  }

  return points.toSorted((a, b) => a.ratio - b.ratio)
}

/**
 * Places tick marks on a track. A number is a tick at that value, an object with a `value` is a
 * tick at that value read as a number (so `'50'` from a JSON attribute works), and anything else is
 * placed by its position in the list, the first at `min` and the last at `max`. Ticks whose value
 * is not a finite number are left out.
 *
 * @param min - The lowest value of the track
 * @param max - The highest value of the track
 * @param ticks - The ticks as given
 * @returns The ticks sorted along the track, each with its index in `ticks`, its value and its ratio clamped to the track
 */
export const getTickPositions = (min: number, max: number, ticks: unknown[]): RangeTickPosition[] => {
  const span = max - min || 1

  return ticks
    .map((tick, index) => {
      const own = tick !== null && typeof tick === 'object' ? (tick as { value?: unknown }).value : undefined
      const value = typeof tick === 'number' ?
        tick :
        (own === undefined || own === null ?
          min + (ticks.length === 1 ? 0 : (index / (ticks.length - 1)) * span) :
          Number(own))

      return { index, ratio: Math.min(Math.max((value - min) / span, 0), 1), value }
    })
    .filter(position => Number.isFinite(position.value))
    .toSorted((a, b) => a.ratio - b.ratio)
}

/**
 * Measures the content box of a slider, inside its borders and padding, where the track and the
 * thumbs are laid out.
 *
 * @param element - The `.form-range` wrapper
 * @returns The content box in viewport coordinates
 */
export const getTrackRect = (element: HTMLElement): DOMRect => {
  const rect = element.getBoundingClientRect()
  const style = getComputedStyle(element)
  const inset = (side: 'Bottom' | 'Left' | 'Right' | 'Top'): number =>
    (Number.parseFloat(style[`border${side}Width`]) || 0) + (Number.parseFloat(style[`padding${side}`]) || 0)

  return new DOMRect(
    rect.left + inset('Left'),
    rect.top + inset('Top'),
    rect.width - inset('Left') - inset('Right'),
    rect.height - inset('Top') - inset('Bottom')
  )
}

/**
 * Composes the `aria-valuetext` of a thumb: the formatted value as text, followed by the label of
 * the tick it sits on when the two differ. Without a formatter the value is announced only with a
 * label, so the browser keeps reading the plain number.
 *
 * @param value - The value of the thumb
 * @param label - The label of the tick the thumb sits on, or `null`
 * @param html - The sanitized output of the value formatter, or `null` without one
 * @returns The text, or `null` when the browser's own announcement is enough
 */
export const getValueText = (value: number, label: string | null, html: string | null): string | null => {
  if (html === null) {
    return label === null ? null : `${value}, ${label}`
  }

  const template = document.createElement('template')
  template.innerHTML = html

  for (const lineBreak of template.content.querySelectorAll('br')) {
    lineBreak.replaceWith(' ')
  }

  const text = (template.content.textContent ?? '').replaceAll(/\s+/g, ' ').trim()
  return label === null || label === text ? text : `${text}, ${label}`
}

/**
 * Tells whether the values of a slider are already in the order its thumbs hold them: ascending
 * and at least `distance` apart once each is sanitized like a native input. A value outside
 * `min` and `max` or off the step grid does not make the order invalid.
 *
 * @param values - The values as given
 * @param grid - The `min`, `max`, `step` and `distance` of the slider
 * @returns `true` when `normalizeValues` only sanitizes the values, without sorting or moving them apart
 */
export const isOrdered = (values: number[], grid: RangeGrid): boolean =>
  normalizeValues(values, grid).every((value, index) => value === sanitizeValue(values[index], grid.min, grid.max, grid.step))

/**
 * Puts the values of a slider in a state every thumb can hold: each one sanitized like a native
 * input with the slider's `min`, `max` and `step`, sorted, and pushed apart to `distance`, first
 * up from the lowest, then down from `max` for values the first pass pushed past it.
 *
 * @param values - The values as given
 * @param grid - The `min`, `max`, `step` and `distance` of the slider
 * @returns A new array of values, one per value given
 */
export const normalizeValues = (values: number[], grid: RangeGrid): number[] => {
  const next = values.map(value => sanitizeValue(value, grid.min, grid.max, grid.step)).toSorted((a, b) => a - b)

  for (let index = 1; index < next.length; index++) {
    next[index] = Math.max(next[index], getThumbBounds(next, index, grid).min)
  }

  for (let index = next.length - 1; index >= 0; index--) {
    next[index] = Math.min(next[index], getThumbBounds(next, index, grid).max)
  }

  return next
}

/**
 * Applies the value sanitization of `<input type="range">` with a `min` attribute to a number:
 * clamps it to the range, rounds it to the nearest step from `min` (half way rounds up, counted
 * in decimals like the browser) and steps back when the rounded value passes `max`. A value that
 * is not a finite number becomes the midpoint, a `max` below `min` counts as `min`, and a step
 * that is not above 0 counts as 1.
 *
 * @param value - The value to sanitize
 * @param min - The lowest value, which is also the step base
 * @param max - The highest value
 * @param step - The step, or `'any'` to leave the value unrounded
 * @returns The value the input would hold
 */
export const sanitizeValue = (value: number, min: number, max: number, step: number | 'any'): number => {
  const top = Math.max(max, min)
  const clamped = Math.min(Math.max(Number.isFinite(value) ? value : min + ((top - min) / 2), min), top)
  const rounded = snapToGrid(clamped, min, step, Math.round)

  return rounded > top ? snapToGrid(clamped, min, step, Math.floor) : rounded
}

/**
 * Writes a value to an input through the prototype setter, so a framework that wraps the
 * instance setter to track values still sees the next input event as a change.
 *
 * @param input - The input to write
 * @param value - The value to write; the browser sanitizes it like any assignment
 */
export const setInputValue = (input: HTMLInputElement, value: number): void => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, `${value}`)
}
