/*!
 * How the vanilla accessibility suite renders and drives each component.
 *
 * Which WCAG criteria a component is tested against, with our coverage status
 * for each, is in a11y/components.mjs. This file only adds, per component, the
 * markup and steps the suite (build/test-a11y.mjs) needs. A component without
 * an entry is audited at rest on the `<Example>` snippets of its docs page
 * (docs/src/content/docs/<component>.mdx), each one's `sandboxJs` snippet
 * running alongside it so options-driven examples render the same as on the
 * page.
 *
 * Entry shape:
 *   examplesFrom (optional) Pull markup from a different docs path.
 *   html         (optional) Inline markup (string or string[]) for components
 *                that have no docs examples to render, or that need a specific,
 *                deterministic structure to drive `interactions`/`assertions`.
 *   interactions (optional) Ordered Playwright steps run *before* axe so a
 *                component can be audited in its open/interactive state. Each
 *                step is one of:
 *                  { click: selector }
 *                  { focus: selector }
 *                  { type: text, on?: selector }
 *                  { press: key, on?: selector }
 *                  { wait: ms }
 *   assertions   (optional) Scripted checks for criteria axe can't verify
 *                statically (keyboard operation, focus order/restore, status
 *                messages). Each assertion is:
 *                  { criterion, label?, steps?: Step[], run: string, expect? }
 *                `steps` run (cumulatively, on the live page) before the check;
 *                `run` is a function body evaluated in-page whose return value is
 *                compared to `expect` (or treated as a boolean when omitted). A
 *                failing assertion on an owned criterion is a CI-breaking FAIL.
 */

/** @typedef {{ click?: string, focus?: string, type?: string, press?: string, on?: string, wait?: number }} Step */
/** @typedef {{ criterion: string, label?: string, steps?: Step[], run: string, expect?: unknown }} A11yAssertion */
/** @typedef {{ examplesFrom?: string, html?: string | string[], interactions?: Step[], assertions?: A11yAssertion[] }} A11yScenario */

/** @type {Record<string, A11yScenario>} */
export const a11yScenarios = {
  'forms/multi-select': {
    // Docs examples are unlabeled fragments, so audit a representative,
    // correctly labelled instance — that is what exercises the component's own
    // wiring (label association, hidden native select) rather than the docs.
    html: `<label for="a11yMultiSelect">Choose technologies</label>
  <select id="a11yMultiSelect" multiple data-coreui-multi-select>
    <option value="angular">Angular</option>
    <option value="react" selected>React.js</option>
    <option value="vue">Vue.js</option>
  </select>`
  },
  'forms/date-picker': {
    interactions: [
      { click: '[data-coreui-timepicker="true"] .form-control-action' },
      { wait: 200 }
    ],
    assertions: [
      {
        criterion: '2.4.3',
        label: 'picking a day with the keyboard hands focus back to the field',
        steps: [
          { press: 'Escape' },
          { wait: 200 },
          { focus: '.picker .form-date-time-section' },
          { press: 'Alt+ArrowDown' },
          { wait: 250 },
          { press: 'Enter' },
          { wait: 400 }
        ],
        run: 'const picker = document.querySelector(\'.date-picker\'); return Boolean(document.activeElement && picker && picker.contains(document.activeElement))'
      },
      {
        criterion: '2.4.3',
        label: 'Tab stays inside the open panel and never lands back on the field',
        steps: [
          { focus: '.picker .form-date-time-section' },
          { press: 'Alt+ArrowDown' },
          { wait: 250 },
          { press: 'Tab' },
          { press: 'Tab' },
          { wait: 150 }
        ],
        run: 'const panel = document.querySelector(\'.date-picker-popup.show\'); return Boolean(panel && document.activeElement && panel.contains(document.activeElement))'
      }
    ]
  },
  'forms/date-range-picker': {
    interactions: [
      { click: '.picker .form-control-action' },
      { wait: 200 }
    ]
  },
  'forms/time-picker': {
    interactions: [
      { click: '.picker .form-control-action' },
      { wait: 200 }
    ]
  },
  'forms/combobox': {
    // The options live in a popup that starts hidden, so open one before axe
    // runs — a collapsed combobox hides the listbox from the audit entirely.
    interactions: [
      { click: '.combobox-toggle[data-coreui-name="option"]' },
      { wait: 100 }
    ]
  },
  'forms/chip-filter': {
    html: `<div class="chip-set chip-filter" aria-label="Departments" data-coreui-chip-filter>
    <span class="chip">Design</span>
    <span class="chip" data-coreui-selected="true">Development</span>
  </div>`
  },
  'forms/chip-input': {
    html: `<div class="chip-input" id="a11yChipInput" data-coreui-chip-input>
    <label class="chip-input-label">Tags</label>
    <span class="chip">Updates</span>
  </div>`,
    assertions: [
      {
        criterion: '4.1.3',
        label: 'adding a chip is announced in the live region of the page',
        steps: [
          { click: '#a11yChipInput input' },
          { type: 'News' },
          { press: 'Enter' },
          { wait: 250 }
        ],
        run: 'const region = document.querySelector(\'[data-coreui-live-announcer] [aria-live="polite"]\'); return Boolean(region && region.textContent.includes(\'News added\'))'
      }
    ]
  },
  'components/chip-set': {
    // Audit a representative labelled, removable set — that is
    // what exercises the component's own role/announcement wiring.
    html: `<div class="chip-set" aria-label="Applied filters" data-coreui-chip-set data-coreui-removable="true">
    <span class="chip">Alpha</span>
    <span class="chip">Beta</span>
  </div>`,
    assertions: [
      {
        criterion: '4.1.3',
        label: 'removing a chip is announced in the live region of the page',
        steps: [{ click: '.chip .chip-remove' }, { wait: 250 }],
        run: 'const region = document.querySelector(\'[data-coreui-live-announcer] [aria-live="polite"]\'); return Boolean(region && region.textContent.includes(\'removed\'))'
      }
    ]
  },
  'components/transfer': {
    assertions: [
      {
        criterion: '4.1.3',
        label: 'moving an option is announced in the live region of the page',
        steps: [
          { click: '#transferItems [data-coreui-transfer-list="source"] .list-box-option' },
          { click: '#transferItems [data-coreui-transfer-move="target"]' },
          { wait: 250 }
        ],
        run: 'const region = document.querySelector(\'[data-coreui-live-announcer] [aria-live="polite"]\'); return Boolean(region && region.textContent.includes(\'moved to\'))'
      }
    ]
  },
  'components/menu': {
    html: `<button class="btn btn-primary" type="button" id="a11yMenuToggle" data-coreui-toggle="menu" aria-expanded="false" aria-haspopup="menu">
    Toggle menu
  </button>
  <div class="menu" role="menu" aria-labelledby="a11yMenuToggle">
    <button class="menu-item" type="button" role="menuitem">Menu item 1</button>
    <button class="menu-item" type="button" role="menuitem">Menu item 2</button>
    <button class="menu-item" type="button" role="menuitem">Menu item 3</button>
  </div>`,
    interactions: [
      { click: '#a11yMenuToggle' },
      { wait: 150 }
    ],
    assertions: [
      {
        criterion: '2.1.1',
        label: 'ArrowDown from the open toggle moves focus to a menu item',
        steps: [{ press: 'ArrowDown' }, { wait: 100 }],
        run: 'return !!(document.activeElement && document.activeElement.classList.contains(\'menu-item\'))'
      }
    ]
  },
  'components/context-menu': {
    html: `<div id="a11yContextMenuArea" tabindex="0" role="region" aria-label="Document" data-coreui-toggle="context-menu">Right-click here</div>
  <div class="menu">
    <a class="menu-item" href="#">Menu item 1</a>
    <a class="menu-item" href="#">Menu item 2</a>
  </div>`,
    assertions: [
      {
        criterion: '2.1.1',
        label: 'Shift+F10 on the focused trigger opens the menu with focus on its first item',
        steps: [{ focus: '#a11yContextMenuArea' }, { press: 'Shift+F10' }, { wait: 100 }],
        run: 'return !!(document.activeElement && document.activeElement.classList.contains(\'menu-item\') && document.activeElement.getAttribute(\'role\') === \'menuitem\')'
      },
      {
        criterion: '2.1.1',
        label: 'ArrowDown in the open menu moves focus to the next item',
        steps: [{ press: 'ArrowDown' }, { wait: 100 }],
        run: 'return document.activeElement === document.querySelectorAll(\'.menu .menu-item\')[1]'
      },
      {
        criterion: '2.1.2',
        label: 'Escape closes the menu and returns focus to the trigger',
        steps: [{ press: 'Escape' }, { wait: 100 }],
        run: 'return document.activeElement === document.getElementById(\'a11yContextMenuArea\')'
      }
    ]
  },
  'components/tab': {
    html: `<ul class="nav nav-tabs" id="a11yTab" role="tablist">
    <li class="nav-item" role="presentation">
      <button class="nav-link active" id="a11yTabHome" data-coreui-toggle="tab" data-coreui-target="#a11yTabHomePane" type="button" role="tab" aria-controls="a11yTabHomePane" aria-selected="true">Home</button>
    </li>
    <li class="nav-item" role="presentation">
      <button class="nav-link" id="a11yTabProfile" data-coreui-toggle="tab" data-coreui-target="#a11yTabProfilePane" type="button" role="tab" aria-controls="a11yTabProfilePane" aria-selected="false">Profile</button>
    </li>
  </ul>
  <div class="tab-content">
    <div class="tab-pane fade show active" id="a11yTabHomePane" role="tabpanel" aria-labelledby="a11yTabHome" tabindex="0"><p>Home content.</p></div>
    <div class="tab-pane fade" id="a11yTabProfilePane" role="tabpanel" aria-labelledby="a11yTabProfile" tabindex="0"><p>Profile content.</p></div>
  </div>`,
    interactions: [
      { focus: '#a11yTabHome' }
    ],
    assertions: [
      {
        criterion: '2.1.1',
        label: 'ArrowRight moves roving focus to the next tab',
        steps: [{ press: 'ArrowRight' }, { wait: 100 }],
        run: 'return document.activeElement && document.activeElement.id === \'a11yTabProfile\''
      },
      {
        criterion: '2.4.3',
        label: 'a tab shown from script takes the focus from the active tab',
        run: 'return window.coreui.Tab.getOrCreateInstance(\'#a11yTabHome\').show().then(() => document.activeElement.id === \'a11yTabHome\')'
      }
    ]
  },
  'components/modal': {
    html: `<button type="button" class="btn btn-primary" id="a11yModalTrigger" data-coreui-toggle="modal" data-coreui-target="#a11yModal">
    Open modal
  </button>
  <div class="modal fade" id="a11yModal" tabindex="-1" aria-labelledby="a11yModalTitle" aria-hidden="true">
    <div class="modal-dialog">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title" id="a11yModalTitle">Modal title</h5>
          <button type="button" class="btn-close" data-coreui-dismiss="modal" aria-label="Close"></button>
        </div>
        <div class="modal-body"><p>Modal body text.</p></div>
      </div>
    </div>
  </div>`,
    interactions: [
      { click: '#a11yModalTrigger' },
      { wait: 500 }
    ],
    assertions: [
      {
        criterion: '2.4.3',
        label: 'opening the modal moves focus inside it',
        run: 'const modal = document.getElementById(\'a11yModal\'); return !!(document.activeElement && modal.contains(document.activeElement) || document.activeElement === modal)'
      },
      {
        criterion: '2.1.1',
        label: 'Escape closes the modal',
        steps: [{ press: 'Escape' }, { wait: 500 }],
        run: 'return !document.getElementById(\'a11yModal\').classList.contains(\'show\')'
      }
    ]
  },
  'components/offcanvas': {
    html: `<button class="btn btn-primary" type="button" id="a11yOffcanvasTrigger" data-coreui-toggle="offcanvas" data-coreui-target="#a11yOffcanvas" aria-controls="a11yOffcanvas">
    Open offcanvas
  </button>
  <div class="offcanvas offcanvas-start" tabindex="-1" id="a11yOffcanvas" aria-labelledby="a11yOffcanvasTitle">
    <div class="offcanvas-header">
      <h5 class="offcanvas-title" id="a11yOffcanvasTitle">Offcanvas</h5>
      <button type="button" class="btn-close" data-coreui-dismiss="offcanvas" aria-label="Close"></button>
    </div>
    <div class="offcanvas-body"><p>Offcanvas body text.</p></div>
  </div>`,
    interactions: [
      { click: '#a11yOffcanvasTrigger' },
      { wait: 500 }
    ],
    assertions: [
      {
        criterion: '2.1.1',
        label: 'Escape closes the offcanvas',
        steps: [{ press: 'Escape' }, { wait: 500 }],
        run: 'return !document.getElementById(\'a11yOffcanvas\').classList.contains(\'show\')'
      }
    ]
  },
  'components/tooltip': {
    html: `<button type="button" class="btn btn-secondary" id="a11yTooltipTrigger" data-coreui-toggle="tooltip" data-coreui-title="Tooltip text">
    Hover or focus me
  </button>`,
    interactions: [
      { focus: '#a11yTooltipTrigger' },
      { wait: 500 }
    ]
  },
  'components/popover': {
    html: `<button type="button" class="btn btn-secondary" id="a11yPopoverTrigger" data-coreui-toggle="popover" data-coreui-title="Popover title" data-coreui-content="Popover body content.">
    Toggle popover
  </button>`,
    interactions: [
      { click: '#a11yPopoverTrigger' },
      { wait: 500 }
    ]
  },
  'components/accordion': {
    html: `<div class="accordion" id="a11yAccordion">
    <details class="accordion-item" name="a11yAccordion" open>
      <summary class="accordion-header"><h3>First</h3></summary>
      <div class="accordion-body">First panel.</div>
    </details>
    <details class="accordion-item" name="a11yAccordion">
      <summary class="accordion-header"><h3>Second</h3></summary>
      <div class="accordion-body">Second panel.</div>
    </details>
  </div>`,
    interactions: [
      { focus: '#a11yAccordion > .accordion-item:last-of-type > .accordion-header' }
    ],
    assertions: [
      {
        criterion: '2.1.1',
        label: 'Enter on a collapsed header opens its panel',
        steps: [{ press: 'Enter' }, { wait: 500 }],
        run: 'return document.querySelector(\'#a11yAccordion > .accordion-item:last-of-type\').open === true'
      },
      {
        criterion: '2.1.1',
        label: 'Enter on an expanded header closes it again',
        steps: [{ press: 'Enter' }, { wait: 500 }],
        run: 'return document.querySelector(\'#a11yAccordion > .accordion-item:last-of-type\').open === false'
      },
      {
        criterion: '1.3.1',
        label: 'A heading inside the summary stays exposed as a heading',
        run: 'return document.querySelector(\'#a11yAccordion .accordion-header > h3\') !== null'
      }
    ]
  }
}
