// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import Stepper from '../../src/stepper.js'

describe('Vertical stepper content', () => {
  let container
  let stepper

  afterEach(() => {
    stepper?.dispose()
    stepper = null
    container.remove()
  })

  const getFixture = () => {
    container = document.createElement('div')
    container.innerHTML = [
      '<div class="stepper">',
      '<ol class="stepper-steps stepper-vertical">',
      '<li class="stepper-item"><button type="button" class="stepper-button" aria-current="step">1</button><div class="stepper-step-content"><div style="height: 200px; margin: 0">One</div></div></li>',
      '<li class="stepper-item"><button type="button" class="stepper-button">2</button><div class="stepper-step-content"><div style="height: 200px; margin: 0">Two</div></div></li>',
      '</ol>',
      '</div>'
    ].join('')
    document.body.append(container)
    stepper = new Stepper(container.querySelector('.stepper'))

    return container.querySelectorAll('.stepper-step-content')
  }

  const wait = ms => new Promise(resolve => {
    setTimeout(resolve, ms)
  })

  it('should collapse the closing content with the stepper transition and hide it at the end', async () => {
    const [closing, opening] = getFixture()

    expect(getComputedStyle(opening).display).toBe('none')
    expect(closing.getBoundingClientRect().height).toBe(200)

    const shown = new Promise(resolve => {
      container.querySelector('.stepper').addEventListener('stepChanged.coreui.stepper', resolve, { once: true })
    })
    stepper.next()
    await wait(100)

    const { height } = closing.getBoundingClientRect()

    expect(height).toBeGreaterThan(0)
    expect(height).toBeLessThan(200)

    await shown
    await wait(50)

    expect(getComputedStyle(closing).display).toBe('none')
    expect(opening.getBoundingClientRect().height).toBe(200)
  })

  it('should leave the focused step in view once the content above it has collapsed', async () => {
    container = document.createElement('div')
    container.innerHTML = [
      '<div class="stepper">',
      '<ol class="stepper-steps stepper-vertical">',
      '<li class="stepper-item" aria-current="step"><span class="stepper-label">One</span><div class="stepper-step-content"><div style="height: 1400px; margin: 0">One</div><button type="button" data-coreui-stepper-action="next">Next</button></div></li>',
      '<li class="stepper-item"><span class="stepper-label">Two</span><div class="stepper-step-content"><p>Two</p></div></li>',
      '</ol>',
      '</div>',
      '<div style="height: 1200px"></div>'
    ].join('')
    document.body.append(container)
    stepper = new Stepper(container.querySelector('.stepper'))

    const next = container.querySelector('[data-coreui-stepper-action="next"]')
    next.scrollIntoView({ block: 'center', behavior: 'instant' })
    next.focus({ preventScroll: true })

    const shown = new Promise(resolve => {
      container.querySelector('.stepper').addEventListener('stepChanged.coreui.stepper', resolve, { once: true })
    })
    next.click()
    await shown
    await wait(600)

    const label = container.querySelectorAll('.stepper-label')[1]
    const { top, bottom } = label.getBoundingClientRect()

    expect(document.activeElement).toBe(label)
    expect(top).toBeGreaterThanOrEqual(0)
    expect(bottom).toBeLessThanOrEqual(window.innerHeight)
  })

  it('should leave the new step in view when the pressed Next got no focus', async () => {
    container = document.createElement('div')
    container.innerHTML = [
      '<div class="stepper">',
      '<ol class="stepper-steps stepper-vertical">',
      '<li class="stepper-item" aria-current="step"><span class="stepper-label">One</span><div class="stepper-step-content"><div style="height: 1400px; margin: 0">One</div><button type="button" data-coreui-stepper-action="next">Next</button></div></li>',
      '<li class="stepper-item"><span class="stepper-label">Two</span><div class="stepper-step-content"><p>Two</p></div></li>',
      '</ol>',
      '</div>',
      '<div style="height: 1200px"></div>'
    ].join('')
    document.body.append(container)
    stepper = new Stepper(container.querySelector('.stepper'))

    const next = container.querySelector('[data-coreui-stepper-action="next"]')
    next.scrollIntoView({ block: 'center', behavior: 'instant' })
    document.activeElement.blur()

    const shown = new Promise(resolve => {
      container.querySelector('.stepper').addEventListener('stepChanged.coreui.stepper', resolve, { once: true })
    })
    next.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true, button: 0 }))
    next.click()
    await shown
    await wait(600)

    const label = container.querySelectorAll('.stepper-label')[1]
    const { top, bottom } = label.getBoundingClientRect()

    expect(document.activeElement).toBe(label)
    expect(top).toBeGreaterThanOrEqual(0)
    expect(bottom).toBeLessThanOrEqual(window.innerHeight)
  })

  it('should leave a clicked step button in view once the content above it has collapsed', async () => {
    container = document.createElement('div')
    container.innerHTML = [
      '<div class="stepper">',
      '<ol class="stepper-steps stepper-vertical">',
      '<li class="stepper-item"><button type="button" class="stepper-button" aria-current="step">One</button><div class="stepper-step-content"><div style="height: 1400px; margin: 0">One</div></div></li>',
      '<li class="stepper-item"><button type="button" class="stepper-button">Two</button><div class="stepper-step-content"><p>Two</p></div></li>',
      '</ol>',
      '</div>',
      '<div style="height: 1200px"></div>'
    ].join('')
    document.body.append(container)
    stepper = new Stepper(container.querySelector('.stepper'))

    const button = container.querySelectorAll('.stepper-button')[1]
    button.scrollIntoView({ block: 'end', behavior: 'instant' })
    button.focus({ preventScroll: true })

    const shown = new Promise(resolve => {
      container.querySelector('.stepper').addEventListener('stepChanged.coreui.stepper', resolve, { once: true })
    })
    button.click()
    await shown
    await wait(600)

    const { top, bottom } = button.getBoundingClientRect()

    expect(document.activeElement).toBe(button)
    expect(top).toBeGreaterThanOrEqual(0)
    expect(bottom).toBeLessThanOrEqual(window.innerHeight)
  })

  it('should leave the label of the previous step clear of a sticky header', async () => {
    container = document.createElement('div')
    container.innerHTML = [
      '<div style="position: sticky; top: 0; z-index: 1; height: 64px; background: #fff"></div>',
      '<div class="stepper">',
      '<ol class="stepper-steps stepper-vertical">',
      '<li class="stepper-item"><span class="stepper-label">One</span><div class="stepper-step-content"><p>One</p></div></li>',
      '<li class="stepper-item" aria-current="step"><span class="stepper-label">Two</span><div class="stepper-step-content"><div style="height: 1400px; margin: 0">Two</div><button type="button" data-coreui-stepper-action="prev">Previous</button></div></li>',
      '</ol>',
      '</div>',
      '<div style="height: 1200px"></div>'
    ].join('')
    document.body.append(container)
    stepper = new Stepper(container.querySelector('.stepper'))

    const prev = container.querySelector('[data-coreui-stepper-action="prev"]')
    prev.scrollIntoView({ block: 'center', behavior: 'instant' })
    prev.focus({ preventScroll: true })

    const shown = new Promise(resolve => {
      container.querySelector('.stepper').addEventListener('stepChanged.coreui.stepper', resolve, { once: true })
    })
    prev.click()
    await shown
    await wait(600)

    const label = container.querySelectorAll('.stepper-label')[0]
    const { top, bottom } = label.getBoundingClientRect()

    expect(document.activeElement).toBe(label)
    expect(top).toBeGreaterThanOrEqual(64)
    expect(bottom).toBeLessThanOrEqual(window.innerHeight)
  })

  it('should not scroll to the step when the focus left it before the content expanded', async () => {
    container = document.createElement('div')
    container.innerHTML = [
      '<div class="stepper">',
      '<ol class="stepper-steps stepper-vertical">',
      '<li class="stepper-item" aria-current="step"><span class="stepper-label">One</span><div class="stepper-step-content"><div style="height: 1400px; margin: 0">One</div><button type="button" data-coreui-stepper-action="next">Next</button></div></li>',
      '<li class="stepper-item"><span class="stepper-label">Two</span><div class="stepper-step-content"><input id="field"></div></li>',
      '</ol>',
      '</div>',
      '<div style="height: 1200px"></div>'
    ].join('')
    document.body.append(container)
    stepper = new Stepper(container.querySelector('.stepper'))

    const next = container.querySelector('[data-coreui-stepper-action="next"]')
    next.scrollIntoView({ block: 'center', behavior: 'instant' })
    next.focus({ preventScroll: true })

    const label = container.querySelectorAll('.stepper-label')[1]
    const scrollIntoView = spyOn(label, 'scrollIntoView').and.callThrough()
    const shown = new Promise(resolve => {
      container.querySelector('.stepper').addEventListener('stepChanged.coreui.stepper', resolve, { once: true })
    })
    next.click()
    container.querySelector('#field').focus({ preventScroll: true })
    await shown
    await wait(50)

    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it('should keep the closing content for as long as the stepper token says', async () => {
    const [closing] = getFixture()

    container.querySelector('.stepper').style.setProperty('--cui-stepper-content-transition', 'height 2s linear')
    stepper.next()
    await wait(500)

    expect(closing.getBoundingClientRect().height).toBeGreaterThan(100)
  })
})

describe('Vertical stepper content rendered by a collapse component', () => {
  let container

  afterEach(() => {
    container.remove()
  })

  const getFixture = () => {
    container = document.createElement('div')
    container.innerHTML = [
      '<div class="stepper">',
      '<ol class="stepper-steps stepper-vertical">',
      '<li class="stepper-item"><button type="button" class="stepper-button" aria-current="step">1</button><div class="stepper-step-content collapse show"><div style="height: 200px; margin: 0">One</div></div></li>',
      '<li class="stepper-item"><button type="button" class="stepper-button">2</button><div class="stepper-step-content collapse">Two</div></li>',
      '</ol>',
      '</div>'
    ].join('')
    document.body.append(container)

    return container.querySelectorAll('.stepper-step-content')
  }

  const close = element => {
    element.classList.add('collapsing')
    element.classList.remove('show')
  }

  it('should keep the closing content laid out while it collapses and hide it at the end', async () => {
    const [closing, closed] = getFixture()

    expect(getComputedStyle(closed).display).toBe('none')

    close(closing)
    await new Promise(resolve => {
      setTimeout(resolve, 100)
    })

    const { height } = closing.getBoundingClientRect()

    expect(getComputedStyle(closing).display).toBe('block')
    expect(height).toBeGreaterThan(0)
    expect(height).toBeLessThan(200)

    await new Promise(resolve => {
      closing.addEventListener('transitionend', resolve, { once: true })
    })
    closing.classList.remove('collapsing')

    expect(getComputedStyle(closing).display).toBe('none')
  })

  it('should collapse for as long as the stepper token says', async () => {
    const [closing] = getFixture()

    container.querySelector('.stepper').style.setProperty('--cui-stepper-content-transition', 'height 2s linear')

    expect(closing.getBoundingClientRect().height).toBe(200)

    close(closing)
    await new Promise(resolve => {
      setTimeout(resolve, 500)
    })

    expect(closing.getBoundingClientRect().height).toBeGreaterThan(100)
  })
})
