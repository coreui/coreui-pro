const cities = {
  de: [
    { value: 'berlin', text: 'Berlin' },
    { value: 'hamburg', text: 'Hamburg' },
    { value: 'munich', text: 'Munich' }
  ],
  pl: [
    { value: 'warszawa', text: 'Warszawa' },
    { value: 'krakow', text: 'Kraków' },
    { value: 'wroclaw', text: 'Wrocław' }
  ],
  us: [
    { value: 'new_york', text: 'New York' },
    { value: 'chicago', text: 'Chicago' },
    { value: 'houston', text: 'Houston' }
  ]
}

const countryElement = document.getElementById('multiSelectCountry')
const city = new coreui.MultiSelect(document.getElementById('multiSelectCity'), {
  multiple: false,
  options: [],
  placeholder: 'Select city'
})

new coreui.MultiSelect(countryElement, {
  multiple: false,
  options: [
    { value: 'de', text: 'Germany' },
    { value: 'pl', text: 'Poland' },
    { value: 'us', text: 'United States' }
  ],
  placeholder: 'Select country'
})

countryElement.addEventListener('change.coreui.multi-select', event => {
  city.setOptions(cities[event.value[0]?.value] ?? [])
  city.setValue([])
})
