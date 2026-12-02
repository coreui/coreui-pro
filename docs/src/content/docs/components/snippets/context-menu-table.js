const table = document.getElementById('contextMenuTable')
const header = document.querySelector('#contextMenuTableMenu .menu-header')

table.addEventListener('show.coreui.context-menu', event => {
  const row = (event.contextmenuEvent?.target ?? document.activeElement).closest('tbody tr')

  if (row) {
    header.textContent = row.dataset.name
  } else if (event.contextmenuEvent) {
    event.preventDefault()
  }
})
