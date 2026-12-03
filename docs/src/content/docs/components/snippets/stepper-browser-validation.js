const browserStepperEl = document.getElementById('browserStepper')
const browserStepperMessage = document.getElementById('browserStepperMessage')
const browserStepperForms = browserStepperEl.querySelectorAll('.stepper-pane form')

new coreui.Stepper(browserStepperEl, {
  beforeStepChange: ({ from }) => browserStepperForms[from - 1].reportValidity()
})

browserStepperEl.addEventListener('finish.coreui.stepper', () => {
  browserStepperMessage.hidden = false
  browserStepperMessage.querySelector('p').focus()
})
