// eslint-disable-next-line import/no-unassigned-import
import '../../../scss/coreui.scss'
import Stepper from '../../src/stepper.js'

describe('Stepper actions with the stylesheet', () => {
  let container

  afterEach(() => {
    container.remove()
  })

  it('should hide the actions and the buttons the stepper hides', () => {
    container = document.createElement('div')
    container.innerHTML = [
      '<div class="stepper">',
      '<ol class="stepper-steps">',
      '<li class="stepper-item"><button type="button" class="stepper-button" aria-current="step">1</button></li>',
      '<li class="stepper-item"><button type="button" class="stepper-button">2</button></li>',
      '</ol>',
      '<div class="stepper-content"><div class="stepper-pane">One</div><div class="stepper-pane">Two</div></div>',
      '<div class="stepper-actions">',
      '<button type="button" class="btn-solid" data-coreui-stepper-action="prev">Previous</button>',
      '<button type="button" class="btn-solid" data-coreui-stepper-action="next">Next</button>',
      '<button type="button" class="btn-solid" data-coreui-stepper-action="finish">Finish</button>',
      '</div>',
      '</div>'
    ].join('')
    document.body.append(container)

    const stepper = new Stepper(container.querySelector('.stepper'))
    const actions = container.querySelector('.stepper-actions')
    const button = name => container.querySelector(`[data-coreui-stepper-action="${name}"]`)

    expect(getComputedStyle(actions).display).toBe('flex')
    expect(getComputedStyle(button('finish')).display).toBe('none')

    stepper.next()

    expect(getComputedStyle(button('next')).display).toBe('none')
    expect(getComputedStyle(button('finish')).display).not.toBe('none')

    stepper.finish()

    expect(getComputedStyle(actions).display).toBe('none')
  })
})
