import { getForwardedOptions } from '../../../src/util/composite.js'

describe('Composite Utilities', () => {
  describe('getForwardedOptions', () => {
    const original = { ariaDayLabel: 'Day', locale: 'default', size: null }

    it('should forward only the options the composite changed from its original default', () => {
      const config = {
        ariaDayLabel: 'Day', locale: 'pl-PL', size: null, unrelated: true
      }

      expect(getForwardedOptions(['ariaDayLabel', 'locale', 'size', 'missing'], config, original)).toEqual({ locale: 'pl-PL' })
    })

    it('should forward an empty value as given', () => {
      expect(getForwardedOptions(['ariaDayLabel', 'locale'], { ariaDayLabel: '', locale: '' }, original)).toEqual({ ariaDayLabel: '', locale: '' })
    })
  })
})
