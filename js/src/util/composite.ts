/**
 * --------------------------------------------------------------------------
 * CoreUI PRO util/composite.js
 * License (https://coreui.io/pro/license/)
 * --------------------------------------------------------------------------
 */

/**
 * Picks the options a composite component hands to one of its parts: each
 * option of the part that the composite's config holds with a value other
 * than the composite's original default.
 *
 * @param keys - The options of the part
 * @param config - The composite's config
 * @param original - The composite's defaults as its module declared them
 * @returns The options to pass to the part
 */
export const getForwardedOptions = (keys: string[], config: Record<string, any>, original: Record<string, any>): Record<string, any> => {
  const forwarded: Record<string, any> = {}

  for (const key of keys) {
    if (key in config && config[key] !== original[key]) {
      forwarded[key] = config[key]
    }
  }

  return forwarded
}
