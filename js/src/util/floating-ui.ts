/**
 * --------------------------------------------------------------------------
 * CoreUI PRO util/floating-ui.ts
 * License (https://coreui.io/pro/license/)
 *
 * This is a modified version of Bootstrap's util/floating-ui.ts
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 * --------------------------------------------------------------------------
 */

import {
  autoUpdate, computePosition, flip, getOverflowAncestors, offset, shift, size, type Middleware
} from '@floating-ui/dom'

/**
 * Types
 */

type ResponsivePlacements = Record<string, string>

interface BreakpointListener {
  mql: MediaQueryList
  handler: (event: MediaQueryListEvent) => void
}

const PROPERTY_ANCHOR_WIDTH = '--cui-anchor-width'

/**
 * Breakpoints for responsive placement (matches SCSS $breakpoints)
 */
export const BREAKPOINTS: Record<string, number> = {
  sm: 576,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536
}

/**
 * Parse a placement string that may contain responsive prefixes
 * Example: "bottom-start md:top-end lg:right" returns { xs: 'bottom-start', md: 'top-end', lg: 'right' }
 *
 * @param placementString - The placement string to parse
 * @param defaultPlacement - The default placement to use for xs/base
 * @returns Object with breakpoint keys and placement values, or null if not responsive
 */
export const parseResponsivePlacement = (placementString: string | null | undefined, defaultPlacement = 'bottom'): ResponsivePlacements | null => {
  // Check if placement contains responsive prefixes (e.g., "bottom-start md:top-end")
  if (!placementString || !placementString.includes(':')) {
    return null
  }

  // Parse the placement string into breakpoint-keyed object
  const parts = placementString.split(/\s+/)
  const placements: ResponsivePlacements = { xs: defaultPlacement } // Default fallback

  for (const part of parts) {
    if (part.includes(':')) {
      // Responsive placement like "md:top-end"
      const [breakpoint, placement] = part.split(':')
      if (BREAKPOINTS[breakpoint] !== undefined) {
        placements[breakpoint] = placement
      }
    } else {
      // Base placement (no prefix = xs/default)
      placements.xs = part
    }
  }

  return placements
}

/**
 * Get the active placement for the current viewport width
 *
 * @param responsivePlacements - Object with breakpoint keys and placement values
 * @param defaultPlacement - Fallback placement
 * @param viewportWidth - Viewport width to resolve against, the current `window.innerWidth` when omitted
 * @returns The active placement for current viewport
 */
export const getResponsivePlacement = (responsivePlacements: ResponsivePlacements | null, defaultPlacement = 'bottom', viewportWidth: number = window.innerWidth): string => {
  if (!responsivePlacements) {
    return defaultPlacement
  }

  // Find the largest breakpoint that matches
  let activePlacement = responsivePlacements.xs || defaultPlacement

  // Check breakpoints in order (sm, md, lg, xl, 2xl)
  for (const breakpoint of Object.keys(BREAKPOINTS)) {
    const minWidth = BREAKPOINTS[breakpoint]
    if (viewportWidth >= minWidth && responsivePlacements[breakpoint]) {
      activePlacement = responsivePlacements[breakpoint]
    }
  }

  return activePlacement
}

/**
 * Create media query listeners for responsive placement changes
 *
 * @param callback - Callback to run when breakpoint changes
 * @returns Array of { mql, handler } objects for cleanup
 */
export const createBreakpointListeners = (callback: (event: MediaQueryListEvent) => void): BreakpointListener[] => {
  const listeners: BreakpointListener[] = []

  for (const breakpoint of Object.keys(BREAKPOINTS)) {
    const minWidth = BREAKPOINTS[breakpoint]
    const mql = window.matchMedia(`(min-width: ${minWidth}px)`)

    mql.addEventListener('change', callback)
    listeners.push({ mql, handler: callback })
  }

  return listeners
}

/**
 * Clean up media query listeners
 *
 * @param listeners - Array of { mql, handler } objects
 */
export const disposeBreakpointListeners = (listeners: BreakpointListener[]): void => {
  for (const { mql, handler } of listeners) {
    mql.removeEventListener('change', handler)
  }
}

/**
 * Public `offset` option shared by the positioned components (Tooltip, Menu, …):
 * an `[skidding, distance]` array, a comma-separated string, or a callback
 * returning that array.
 */
type FloatingOffsetOption = number[] | string | ((data: Record<string, any>, element: HTMLElement) => number[])

/**
 * Public `floatingConfig` option: a Floating UI config object, a function that
 * refines the default config, or null.
 */
type FloatingConfigOption = Record<string, any> | ((defaultConfig: Record<string, any>) => Record<string, any>) | null

/**
 * Floating UI offset value: a number, an axis object, or our `[skidding, distance]` array
 */
type FloatingOffsetInput = number | number[] | { mainAxis?: number, crossAxis?: number, alignmentAxis?: number | null }
type FloatingOffsetValue = Exclude<FloatingOffsetInput, number[]>

/**
 * Normalize an offset value into Floating UI's offset shape.
 * A `[skidding, distance]` array becomes `{ mainAxis: distance, crossAxis: skidding }`;
 * numbers and axis objects pass through unchanged.
 */
export const toFloatingOffset = (value: FloatingOffsetInput): FloatingOffsetValue => {
  return Array.isArray(value) ? { mainAxis: value[1] || 0, crossAxis: value[0] || 0 } : value
}

/**
 * Floating UI middleware that writes the width of the reference as the
 * `--cui-anchor-width` custom property of the floating element, so its
 * stylesheet can size the panel by its field (the combobox panel takes it as
 * its `min-width`). A reference without width (not laid out yet) removes the
 * property. A changed width resets the measured rects; put it before `flip` and
 * `shift`, so they place the panel at its final size. Under `autoUpdate` the
 * value follows the reference while it resizes.
 *
 * @returns The middleware that writes `--cui-anchor-width` on the floating element.
 */
export const matchAnchorWidth = (): Middleware => {
  let written: string | undefined

  return {
    name: 'matchAnchorWidth',
    fn({ elements, rects }) {
      const width = rects.reference.width > 0 ? `${rects.reference.width}px` : ''

      if (width === written) {
        return {}
      }

      written = width

      if (width) {
        elements.floating.style.setProperty(PROPERTY_ANCHOR_WIDTH, width)
      } else {
        elements.floating.style.removeProperty(PROPERTY_ANCHOR_WIDTH)
      }

      return { reset: { rects: true } }
    }
  }
}

/**
 * Floating UI `size` middleware that caps the floating element's `max-height` at
 * the height left between its placement and the edge of its clipping ancestors
 * and lets it scroll vertically, so a panel taller than the space on either
 * side of its field stays on screen, while a panel that fits keeps its height.
 * Put it after `flip` and `shift`, so it measures the final placement, and
 * clear `max-height` before a panel opens again, so `flip` measures it at its
 * full height.
 *
 * @returns The middleware that writes `max-height` and `overflow-y` on the floating element.
 */
export const matchAvailableHeight = (): Middleware => size({
  apply({ availableHeight, elements }) {
    Object.assign(elements.floating.style, {
      maxHeight: `${Math.max(0, availableHeight)}px`,
      overflowY: 'auto'
    })
  }
})

/**
 * The centre of the part of an element that its overflow ancestors and the
 * visual viewport leave visible, in viewport coordinates. The body is not
 * treated as a clipping box, since its overflow usually belongs to the viewport.
 *
 * @param element - The element to measure.
 * @returns The centre as `{ x, y }`, or `null` when no part of the element is visible.
 */
export const getVisibleCenter = (element: Element): { x: number, y: number } | null => {
  let { bottom, left, right, top } = element.getBoundingClientRect()

  for (const ancestor of getOverflowAncestors(element, [], false)) {
    if (ancestor === element.ownerDocument.body) {
      continue
    }

    let clip: DOMRect

    if (ancestor instanceof Element) {
      const box = ancestor.getBoundingClientRect()
      clip = new DOMRect(box.left + ancestor.clientLeft, box.top + ancestor.clientTop, ancestor.clientWidth, ancestor.clientHeight)
    } else if ('offsetLeft' in ancestor) {
      clip = new DOMRect(ancestor.offsetLeft, ancestor.offsetTop, ancestor.width, ancestor.height)
    } else {
      continue
    }

    bottom = Math.min(bottom, clip.bottom)
    left = Math.max(left, clip.left)
    right = Math.min(right, clip.right)
    top = Math.max(top, clip.top)
  }

  return right > left && bottom > top ? { x: (left + right) / 2, y: (top + bottom) / 2 } : null
}

const hasConstrainingAncestor = (anchor: HTMLElement | null, boundary: HTMLElement): boolean => {
  let node = anchor?.parentElement

  while (node && node !== boundary) {
    const styles = getComputedStyle(node)

    if (
      styles.overflow !== 'visible' ||
      styles.transform !== 'none' ||
      styles.filter !== 'none' ||
      styles.perspective !== 'none' ||
      styles.contain.includes('paint') ||
      styles.willChange.includes('transform')
    ) {
      return true
    }

    node = node.parentElement
  }

  return false
}

/**
 * Picks where a panel opens: the configured container, which an open modal dialog around the anchor
 * overrides when it lies outside it, since outside is inert. Without one the panel stays by the
 * anchor, unless an ancestor would clip it or move it (`overflow`, `transform`, `filter`,
 * `perspective`, `contain: paint`, `will-change: transform`), then it goes to the open dialog around
 * the anchor or the body.
 *
 * @param anchor - The element the panel opens from.
 * @param explicitContainer - The configured container.
 * @returns The element to append to, or `null` to stay by the anchor.
 */
export const resolvePopupContainer = (anchor: HTMLElement | null, explicitContainer: HTMLElement | null = null): HTMLElement | null => {
  const dialog = anchor?.closest('dialog[open]') as HTMLElement | null

  if (explicitContainer) {
    return dialog?.matches(':modal') && !dialog.contains(explicitContainer) ? dialog : explicitContainer
  }

  const boundary = dialog ?? document.body

  return hasConstrainingAncestor(anchor, boundary) ? boundary : null
}

/**
 * Positions a combobox-family panel under its field: bottom-start placement
 * (mirrored in RTL), a 2px main-axis offset, flip and shift within the clipping
 * ancestors, the field's width as `--cui-anchor-width` (`matchAnchorWidth`),
 * which `autoUpdate` keeps current while the field resizes, and a `max-height`
 * capped at the space left on the chosen side (`matchAvailableHeight`), measured
 * from the panel's full height when positioning starts. The panel has no `top` until its first
 * position, also when it was shown before.
 *
 * @param anchor - The field the panel belongs to.
 * @param content - The panel.
 * @returns `ready`, which settles once the panel has its first position and
 * width, `update()` to reposition now and `destroy()` to stop following the
 * field. `top` and `left` that resolve after `destroy()` are not applied.
 */
export const createAnchoredPosition = (anchor: Element, content: HTMLElement): { destroy: () => void, ready: Promise<void>, update: () => Promise<void> } => {
  let disposed = false
  content.style.maxHeight = ''
  content.style.top = ''

  const update = async (): Promise<void> => {
    if (disposed || !content || !content.isConnected) {
      return
    }

    const { x, y } = await computePosition(anchor, content, {
      middleware: [
        matchAnchorWidth(),
        offset({ mainAxis: 2 }),
        flip(),
        shift({ boundary: 'clippingAncestors' }),
        matchAvailableHeight()
      ],
      placement: 'bottom-start'
    })

    if (disposed || !content.isConnected) {
      return
    }

    Object.assign(content.style, {
      position: 'absolute',
      left: `${x}px`,
      top: `${y}px`
    })
  }

  const ready = update()
  const cleanup = autoUpdate(anchor, content, update)

  return {
    destroy(): void {
      disposed = true
      cleanup()
    },
    ready,
    update
  }
}

export type {
  BreakpointListener, ResponsivePlacements, FloatingOffsetValue, FloatingOffsetOption, FloatingConfigOption
}
