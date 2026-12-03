const formStepperEl = document.getElementById('formStepper')
const formStepperMessage = document.getElementById('formStepperMessage')
const formStepperForms = formStepperEl.querySelectorAll('.stepper-pane form')

const formStepper = new coreui.Stepper(formStepperEl, {
  beforeStepChange: ({ from }) => coreui.Form.getOrCreateInstance(formStepperForms[from - 1]).validate()
})

for (const form of formStepperForms) {
  form.addEventListener('submit', event => {
    event.preventDefault()
    formStepper.next()
  })
}

formStepperEl.addEventListener('finish.coreui.stepper', () => {
  formStepperMessage.hidden = false
  formStepperMessage.querySelector('p').focus()
})
