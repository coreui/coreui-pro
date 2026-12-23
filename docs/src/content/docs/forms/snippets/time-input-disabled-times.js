const myTimeInputDisabledTimes = document.getElementById('myTimeInputDisabledTimes')

const optionsTimeInputDisabledTimes = {
  locale: 'en-US',
  format: 'HH:mm',
  date: '11:30',
  disabledDateMessage: 'This time is not available.',
  disabledDates: [
    [new Date(1970, 0, 1, 12, 0), new Date(1970, 0, 1, 13, 0)],
    new Date(1970, 0, 1, 15, 30)
  ]
}

new coreui.TimeInput(myTimeInputDisabledTimes, optionsTimeInputDisabledTimes)
