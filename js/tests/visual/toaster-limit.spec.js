/*!
 * A toast pushed over the limit fades out before it leaves the layout, and that
 * fade exists only with the stylesheet.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import Toaster from '../../src/toaster.js'

let host
let toaster

const wait = ms => new Promise(resolve => {
  setTimeout(resolve, ms)
})

const until = (element, check) => new Promise(resolve => {
  if (check()) {
    resolve()
    return
  }

  const observer = new MutationObserver(() => {
    if (check()) {
      observer.disconnect()
      resolve()
    }
  })
  observer.observe(element, { attributes: true, attributeFilter: ['style', 'data-coreui-limited'] })
})

describe('toaster limit', () => {
  afterEach(() => {
    toaster?.dispose()
    toaster = null
    host?.remove()
  })

  it('should keep a toast that was released and limited again until its new fade has ended', async () => {
    host = document.createElement('div')
    host.className = 'toast-container position-static'
    document.body.append(host)
    toaster = new Toaster(host, { limit: 2, timeout: 0 })

    toaster.add({ title: 'Alpha', description: 'x' })
    const bravo = toaster.add({ title: 'Bravo', description: 'x' })
    const alpha = [...host.querySelectorAll('.toast')].find(toast => toast.textContent.includes('Alpha'))

    toaster.close(bravo)
    await wait(250)
    toaster.add({ title: 'Charlie', description: 'x' })
    await until(alpha, () => alpha.hasAttribute('data-coreui-limited'))
    await until(alpha, () => !alpha.hasAttribute('data-coreui-limited'))
    await wait(100)

    toaster.add({ title: 'Delta', description: 'x' })
    const limitedAgain = performance.now()
    await until(alpha, () => alpha.style.display === 'none')

    expect(performance.now() - limitedAgain).toBeGreaterThan(280)
  })
})
