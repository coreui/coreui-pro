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
