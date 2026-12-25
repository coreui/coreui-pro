/*!
 * The WCAG criteria each component is tested against.
 *
 * Adapted from Bootstrap's WCAG conformance suite (twbs/bootstrap#42502,
 * build/a11y.config.mjs); the per-component criterion selection and notes below
 * are our own, verified against the CoreUI sources.
 *
 * Shared by the editions: the vanilla suite (build/test-a11y.mjs) and docs read
 * it from here, the React and Vue ones from the package, where an edition
 * replaces the status or note of a criterion that differs there. The criterion
 * catalog and the criterion -> axe rule mapping live in a11y/wcag.mjs.
 *
 * Entry shape:
 *   component   Logical id, the path of the component's docs page.
 *   criteria[]  { criterion, status, note? }
 *                 criterion  Key into wcagCriteria (e.g. '4.1.2').
 *                 status     'built-in' | 'partial' | 'author'
 *                              built-in/partial -> machine-checkable criteria are
 *                              asserted PASS/FAIL; author -> reported only.
 *                 note       Rationale shown in the docs. Name an option without
 *                            the word "option", and leave out data attributes:
 *                            the same text describes a React or Vue prop.
 *
 * Criteria that a component does not yet fully satisfy are not marked
 * `built-in`; their `note` is prefixed with "GAP:".
 */

/** @typedef {{ criterion: string, status: 'built-in' | 'partial' | 'author', note?: string }} A11yCriterion */
/** @typedef {{ component: string, criteria: A11yCriterion[] }} A11yComponent */

/** @type {A11yComponent[]} */
export const a11yComponents = [
  // ---------------------------------------------------------------------------
  // Forms
  // ---------------------------------------------------------------------------
  {
    component: 'forms/otp-input',
    criteria: [
      {
        criterion: '3.3.8',
        status: 'built-in',
        note: 'The code is one text input, so pasting it, or receiving it from SMS autofill or a password manager, fills every slot at once.'
      },
      {
        criterion: '1.3.5',
        status: 'built-in',
        note: 'The input carries autocomplete="one-time-code", and inputmode="numeric" when the code is numeric, so browsers and autofill know what it is for.'
      },
      {
        criterion: '3.3.2',
        status: 'author',
        note: 'Give the input a visible label tied to its id, or an aria-label; the drawn slots are hidden from assistive technology.'
      },
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'One native input holds the whole code, so it is read as a single entry; the drawn slots are aria-hidden.'
      },
      {
        criterion: '2.2.1',
        status: 'author',
        note: 'Give codes a generous expiry (≥ ~60s) for cognitive and motor needs.'
      },
      {
        criterion: '3.3.7',
        status: 'author',
        note: 'Don\'t force re-entry of a code already provided in the same flow.'
      }
    ]
  },
  {
    component: 'forms/autocomplete',
    criteria: [
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'The input gets role=combobox with aria-autocomplete, aria-expanded and aria-haspopup, plus aria-controls while the dropdown is open; the dropdown is a listbox of role=option items carrying aria-selected/aria-disabled.'
      },
      {
        criterion: '4.1.3',
        status: 'partial',
        note: 'When searchNoResultsLabel is set, the "no results" message is a role=status region inside the open list, so it is announced without moving focus. Without it, no message says that nothing matches.'
      },
      {
        criterion: '2.1.1',
        status: 'partial',
        note: 'Arrow keys move through the options, Enter picks one, Esc closes the list and Tab moves on, or accepts the inline hint when hints are shown. Home, End and Space stay with the text in the input.'
      },
      {
        criterion: '3.3.2',
        status: 'author',
        note: 'Give the input a visible label, tied to it by its id, or an aria-label; a placeholder is not a label.'
      }
    ]
  },
  {
    component: 'forms/multi-select',
    criteria: [
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'The field, which is the search input when search is on, is a role=combobox named from its label, with aria-expanded and aria-haspopup=dialog, and aria-controls pointing at the role=dialog panel while it is open. The options are a role=listbox (multiselectable when multiple selection is on) of role=option items, and the native select is hidden from assistive technology.'
      },
      {
        criterion: '4.1.3',
        status: 'built-in',
        note: 'Removing values from the field, with a chip\'s remove button, the clear button or Backspace, is announced in a visually hidden polite live region. Choosing options in the list is conveyed by each option\'s selected state.'
      },
      {
        criterion: '2.1.1',
        status: 'partial',
        note: 'Enter or ArrowDown opens the panel; arrow keys and Home/End move through the options, Space or Enter selects, Tab stays inside the open panel and Esc closes it.'
      },
      {
        criterion: '3.3.2',
        status: 'author',
        note: 'Name the control with a visible label tied to its id, or with aria-label or aria-labelledby; a placeholder is not a label.'
      }
    ]
  },
  {
    component: 'forms/date-picker',
    criteria: [
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'The toggle carries aria-haspopup=dialog and aria-expanded, plus aria-controls while the panel is open, and the panel is a role=dialog with aria-modal. With a time part, the dialog holds the calendar and the time controls together.'
      },
      {
        criterion: '1.3.1',
        status: 'built-in',
        note: 'The open panel is a grid of gridcells; the navigation buttons sit outside it.'
      },
      {
        criterion: '2.1.1',
        status: 'partial',
        note: 'Alt+ArrowDown or F4 opens the panel, Esc closes it, and the arrow keys walk the calendar.'
      },
      {
        criterion: '2.4.3',
        status: 'built-in',
        note: 'The panel is a modal dialog, so Tab cycles inside it and never lands back on the field. Closing it with Esc, or by picking a day when there is no time part, returns focus to where it was when the panel opened: the field or its toggle.'
      }
    ]
  },
  {
    component: 'forms/date-range-picker',
    criteria: [
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'Both calendars open under one toggle that carries aria-haspopup=dialog and aria-expanded, plus aria-controls while the panel is open. The range is a group of two date fields whose parts are spinbuttons, and the separator icon is hidden from assistive technology.'
      },
      {
        criterion: '1.3.1',
        status: 'built-in',
        note: 'Each calendar in the open panel is a grid of gridcells.'
      },
      {
        criterion: '2.1.1',
        status: 'partial',
        note: 'Alt+ArrowDown or F4 opens the panel, Esc closes it, and the arrow keys walk both calendars.'
      }
    ]
  },
  {
    component: 'forms/time-picker',
    criteria: [
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'The toggle carries aria-haspopup=dialog and aria-expanded, plus aria-controls while the panel is open, and the panel is a role=dialog.'
      },
      {
        criterion: '1.3.1',
        status: 'built-in',
        note: 'The open panel is a group named "Time" holding a labelled list for hours and minutes, for seconds when they are shown, and for AM/PM in 12-hour format.'
      },
      {
        criterion: '2.1.1',
        status: 'partial',
        note: 'Alt+ArrowDown or F4 opens the panel, Esc closes it, the up and down arrows walk a time list and the left and right arrows move between lists.'
      }
    ]
  },
  {
    component: 'forms/combobox',
    criteria: [
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'The toggle is a button with aria-haspopup=listbox and aria-expanded that drives the list through aria-activedescendant; the list is a role=listbox of role=option items with aria-selected. The hidden select that submits the value is kept out of the accessibility tree.'
      },
      {
        criterion: '1.3.1',
        status: 'built-in',
        note: 'The opened listbox contains only option and group children — the caret and the hidden input sit outside it.'
      },
      {
        criterion: '2.1.1',
        status: 'partial',
        note: 'Enter, Space, ArrowDown or ArrowUp opens the list. Arrow keys, Home/End and typing a letter move through it, Enter or Space picks, Esc closes it and Tab moves on. With a search field, Home, End and Space stay with the search text.'
      },
      {
        criterion: '3.3.2',
        status: 'author',
        note: 'Name the toggle with a visible label or aria-label; a placeholder is not a label.'
      }
    ]
  },
  {
    component: 'forms/chip-filter',
    criteria: [
      {
        criterion: '2.1.1',
        status: 'partial',
        note: 'Arrow keys and Home/End move focus across chips, and Enter or Space toggles selection; Shift ranges and Ctrl or Cmd + A extend it in multiple mode.'
      },
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'A horizontal listbox of option chips with aria-selected; aria-required and aria-invalid are on the listbox.'
      },
      {
        criterion: '1.4.1',
        status: 'built-in',
        note: 'A selected chip shows a check icon, so the state does not rest on color.'
      }
    ]
  },
  {
    component: 'forms/chip-input',
    criteria: [
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'The container carries no invalid ARIA (disabled/readonly semantics live on the native inner input); chip remove buttons are labelled via ariaRemoveLabel.'
      },
      {
        criterion: '3.3.2',
        status: 'partial',
        note: 'The label shown inside the field is tied to the text input by an id, generated when you give none. Without that label, name the field with aria-label.'
      },
      {
        criterion: '2.1.1',
        status: 'partial',
        note: 'Enter adds a chip. Backspace or Delete in an empty input, or the arrow toward the chips with the caret at the start, moves to the last chip; arrow keys and Home/End move between chips, and Backspace or Delete removes the focused one.'
      },
      {
        criterion: '4.1.3',
        status: 'built-in',
        note: 'Adding and removing chips is announced in a visually hidden polite live region.'
      }
    ]
  },
  {
    component: 'components/chip-set',
    criteria: [
      {
        criterion: '2.1.1',
        status: 'partial',
        note: 'Arrow keys and Home/End move focus across chips, and Backspace or Delete removes a chip.'
      },
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'A removable set is a grid of gridcell chips in rows, with a real named remove button; a static set is a list of listitem chips; a standalone selectable chip is a toggle button with aria-pressed.'
      },
      {
        criterion: '1.3.1',
        status: 'built-in',
        note: 'The grid contains only rows and the list only items; additions and removals are announced through the live region of the page, not from inside the set.'
      },
      {
        criterion: '4.1.3',
        status: 'built-in',
        note: 'Adding and removing chips is announced in a visually hidden polite live region; the wording comes from ariaAddedAnnouncement and ariaRemovedAnnouncement.'
      }
    ]
  },
  {
    component: 'forms/password-input',
    criteria: [
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'The visibility toggle reflects its state via aria-pressed and the control stays a native password/text input.'
      },
      {
        criterion: '3.3.8',
        status: 'built-in',
        note: 'Paste is not blocked, and revealing the typed password reduces reliance on memory.'
      },
      {
        criterion: '3.3.2',
        status: 'author',
        note: 'Give the input an id and a visible label tied to it; a placeholder is not a label.'
      }
    ]
  },
  {
    component: 'forms/password-strength',
    criteria: [
      {
        criterion: '4.1.3',
        status: 'built-in',
        note: 'The label, warning and suggestions share one role=status/aria-live=polite region, so the verdict is announced as a single polite message. Debouncing keeps the region from updating on every keystroke.'
      },
      {
        criterion: '1.4.1',
        status: 'built-in',
        note: 'Strength is carried by the text label, not by the bar colour alone; the segmented bar is aria-hidden because it only restates that label.'
      },
      {
        criterion: '1.4.3',
        status: 'built-in',
        note: 'The level text and the pending busyLabel text keep at least 4.5:1 on the page background in the light and dark themes.'
      },
      {
        criterion: '3.3.2',
        status: 'author',
        note: 'Pair the password field with a visible label tied to its id.'
      }
    ]
  },
  {
    component: 'forms/range',
    criteria: [
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'The control is a native range input; the tooltip and the tick marks the component adds are aria-hidden decorations, so the value is announced once.'
      },
      {
        criterion: '2.1.1',
        status: 'built-in',
        note: 'Native range input, operable with the arrow keys; the component adds no focusable element.'
      },
      {
        criterion: '3.3.2',
        status: 'author',
        note: 'Label the input; the tooltip is aria-hidden and not a substitute for a label.'
      }
    ]
  },
  {
    component: 'forms/range-slider',
    criteria: [
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'Each thumb is a native range input, which exposes its value, minimum and maximum, with aria-orientation when vertical; multi-thumb sliders get a per-thumb aria-label (ariaThumbLabel), and aria-valuetext carries the tooltipsFormat text or the label of the tick a thumb sits on.'
      },
      {
        criterion: '2.1.1',
        status: 'partial',
        note: 'Each thumb is a native range input operated with the arrow keys, and a thumb cannot be moved past its neighbour.'
      },
      {
        criterion: '3.3.2',
        status: 'author',
        note: 'Label the slider group; per-thumb labels default to Minimum/Maximum value only for two thumbs.'
      }
    ]
  },
  {
    component: 'forms/rating',
    criteria: [
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'Each item is a native radio input named by ariaItemLabel (\'N of M\' by default), with its checked state. Name the group with aria-label or aria-labelledby.'
      },
      {
        criterion: '2.1.1',
        status: 'partial',
        note: 'The stars are native radio buttons, so Tab reaches the group and the arrow keys change the value; in read-only mode the arrow keys do nothing.'
      },
      {
        criterion: '1.4.1',
        status: 'author',
        note: 'Selected and unselected stars have the same shape and differ only in colour. The value is exposed through the checked radio; where sighted users must read the rating, show the value as text or use icons with distinct filled and outline shapes.'
      }
    ]
  },
  // ---------------------------------------------------------------------------
  // Components
  // ---------------------------------------------------------------------------
  {
    component: 'components/calendar',
    criteria: [
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'The calendar is a role=grid of role=gridcell cells, so a day, month, quarter or year can be marked selected. Each day cell carries an aria-label with its full date unless you render the day\'s content yourself, month, quarter and year cells are named by their text, today\'s cell carries aria-current="date", and with whole weeks selectable the selected week row carries aria-selected.'
      },
      {
        criterion: '1.3.1',
        status: 'built-in',
        note: 'Rows and cells keep their grid roles in every panel, so the months, quarters and years views read as a grid rather than a bare table.'
      },
      {
        criterion: '2.1.1',
        status: 'partial',
        note: 'Arrow keys walk the grid, Home and End jump to the edges of the row, Page Up and Page Down change the period, and Enter picks.'
      }
    ]
  },
  {
    component: 'components/list-box',
    criteria: [
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'The list is a role=listbox with aria-multiselectable and aria-busy following its settings; every option is a role=option with aria-selected unless selection is off. A companion field gets aria-controls and aria-activedescendant while the list is on the page, and the search input is named by ariaSearchLabel.'
      },
      {
        criterion: '1.3.1',
        status: 'author',
        note: 'GAP: a group label made selectable with sectionsSelectable is a role=button inside the list, which breaks the listbox\'s required-children rule.'
      },
      {
        criterion: '2.1.1',
        status: 'partial',
        note: 'Arrow keys, Home/End, Space, Shift and Ctrl ranges and Ctrl+A operate the list, typing a letter jumps to a matching option, and the highlighted option is kept in view.'
      }
    ]
  },
  {
    component: 'components/transfer',
    criteria: [
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'Each move button is named by ariaMoveToTargetLabel, ariaMoveToSourceLabel, ariaMoveAllToTargetLabel or ariaMoveAllToSourceLabel. Each side\'s options are a role=listbox named by the side\'s title.'
      },
      {
        criterion: '1.3.1',
        status: 'built-in',
        note: 'Both sides are listboxes holding only option and group children; the select-all header and the move buttons sit outside them.'
      },
      {
        criterion: '2.1.1',
        status: 'partial',
        note: 'Each list is operated like a standalone list box, and the move buttons sit between the lists in the tab order.'
      },
      {
        criterion: '4.1.3',
        status: 'built-in',
        note: 'Every move is announced in a visually hidden polite live region, with the number of items and the destination list (ariaMovedAnnouncement).'
      }
    ]
  },
  {
    component: 'components/menu',
    criteria: [
      {
        criterion: '2.1.1',
        status: 'built-in',
        note: 'Arrow keys move between items, Enter or Space activates one or opens its submenu, Home and End jump to the first and last item, Esc closes the menu (or only the submenu focus is in) and returns focus to the toggle, and Tab moves on: a menu of commands closes, any other panel closes only the submenus the focus leaves.'
      },
      {
        criterion: '1.4.13',
        status: 'built-in',
        note: 'Submenus opened on hover stay open while hovered and dismiss with Esc, with a grace delay for diagonal movement.'
      },
      {
        criterion: '2.4.7',
        status: 'built-in',
        note: 'A focused menu item gets a highlighted background of its own, stronger than the one on hover.'
      },
      {
        criterion: '4.1.2',
        status: 'partial',
        note: 'Menus are generic and get no menu roles on their own. For a menu of commands add role=\'menu\' to the panel: the component then writes role=\'menuitem\' on the items and role=\'none\' on wrappers and headers. It always writes aria-expanded on the toggle and on submenu triggers.'
      }
    ]
  },
  {
    component: 'components/context-menu',
    criteria: [
      {
        criterion: '2.1.1',
        status: 'built-in',
        note: 'Shift+F10 and the Menu key open the menu at the focused trigger with focus on the first item; arrow keys, Enter (Space too on button items), Home/End and Esc operate it. Tab does nothing in the open menu, as in a native context menu.'
      },
      {
        criterion: '2.1.2',
        status: 'built-in',
        note: 'Esc closes the menu and returns focus to the trigger, also with focus on the trigger area.'
      },
      {
        criterion: '2.4.7',
        status: 'built-in',
        note: 'A focused menu item gets a highlighted background of its own, stronger than the one on hover.'
      },
      {
        criterion: '4.1.2',
        status: 'partial',
        note: 'The component writes role=\'menu\'/\'menuitem\' itself and names the panel from ariaMenuLabel. Give a non-interactive trigger tabindex="0", a role and a name, and a nearby hint that a context menu exists.'
      }
    ]
  },
  {
    component: 'components/tab',
    criteria: [
      {
        criterion: '2.1.1',
        status: 'built-in',
        note: 'Arrow keys, Home and End move focus across the tabs with a roving tabindex and activate the focused tab.'
      },
      {
        criterion: '4.1.2',
        status: 'partial',
        note: 'The component adds role=tablist, tab, tabpanel and presentation on the element that wraps a tab, aria-selected, a roving tabindex and, when the tab has an id, aria-labelledby on its panel, where the markup lacks them. It does not add aria-controls: give each tab one that points at its panel.'
      },
      {
        criterion: '2.4.3',
        status: 'built-in',
        note: 'When a script shows another tab while the focus is on the active tab or in its panel, the focus moves to the tab that was shown; focus elsewhere on the page is left alone.'
      }
    ]
  },
  {
    component: 'components/stepper',
    criteria: [
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'When the steps are buttons with panes below, they are a tablist of role=tab buttons with aria-selected, each linked to its role=tabpanel pane through aria-controls and aria-labelledby. When each step holds its own content, the step buttons are disclosure buttons with aria-expanded. Steps that are not buttons are a list with aria-current="step". Inactive panes are hidden from screen readers too.'
      },
      {
        criterion: '2.1.1',
        status: 'partial',
        note: 'Arrow keys, Home and End move between step buttons when they switch panes or the layout is vertical; otherwise Tab reaches each one. In linear mode the steps after the next one are disabled.'
      },
      {
        criterion: '4.1.3',
        status: 'partial',
        note: 'The stepper does not validate forms: check the step before moving on and move focus to the first invalid field, as the examples do. A step change moves focus to the new step button when it takes focus away: focus was in the pane or step content being closed or on a step button, or the focused button was hidden, disabled or removed. A button that stays visible keeps focus.'
      }
    ]
  },
  {
    component: 'components/modal',
    criteria: [
      {
        criterion: '4.1.2',
        status: 'partial',
        note: 'The modal is a native dialog element opened as a modal dialog unless modal is set to false, so the browser exposes its role and makes the rest of the page inert while it is open. Name it with aria-labelledby pointing at its title and give the dismiss button an accessible name.'
      },
      {
        criterion: '2.4.3',
        status: 'built-in',
        note: 'Opening moves focus into the dialog, and the rest of the page is inert while it is open, so Tab stays within the dialog. Closing returns focus to the element that had it when the dialog opened.'
      },
      {
        criterion: '2.1.1',
        status: 'built-in',
        note: 'Esc closes the dialog unless keyboard is set to false.'
      },
      {
        criterion: '2.1.2',
        status: 'built-in',
        note: 'Esc and the dismiss button close the dialog and make the page interactive again, so focus is never trapped.'
      }
    ]
  },
  {
    component: 'components/offcanvas',
    criteria: [
      {
        criterion: '4.1.2',
        status: 'partial',
        note: 'The offcanvas is a native dialog element. With a backdrop, or with page scrolling off, it opens as a modal dialog and the rest of the page is inert; with the backdrop off and page scrolling on it opens non-modally and the page stays interactive. Name it with aria-labelledby and give the dismiss button an accessible name.'
      },
      {
        criterion: '2.1.1',
        status: 'built-in',
        note: 'Esc closes the panel unless keyboard is set to false.'
      },
      {
        criterion: '2.1.2',
        status: 'built-in',
        note: 'Esc and the dismiss button close the panel and make the page interactive again, and focus returns to the element that had it when the panel opened, so focus is never trapped.'
      }
    ]
  },
  {
    component: 'components/tooltip',
    criteria: [
      {
        criterion: '1.4.3',
        status: 'built-in',
        note: 'The tooltip text stays fully opaque; only the background is translucent, so the text keeps its contrast.'
      },
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'The tip has role=tooltip, and the trigger points at it through aria-describedby while it is shown.'
      },
      {
        criterion: '1.4.13',
        status: 'built-in',
        note: 'Shown on hover and focus. The tip stays open while the pointer moves onto it or focus moves into it, and closes once both leave; Esc dismisses it without moving focus.'
      }
    ]
  },
  {
    component: 'components/popover',
    criteria: [
      {
        criterion: '1.4.3',
        status: 'built-in',
        note: 'Popover header and body text meet the contrast minimum against the popover surface.'
      },
      {
        criterion: '4.1.2',
        status: 'built-in',
        note: 'The popover has role=tooltip, and the trigger points at it through aria-describedby while it is shown.'
      },
      {
        criterion: '2.1.1',
        status: 'built-in',
        note: 'Click/Enter toggles the popover on a focusable trigger; the default trigger is click, not hover-only.'
      }
    ]
  },
  {
    component: 'components/toasts',
    criteria: [
      {
        criterion: '1.4.3',
        status: 'built-in',
        note: 'Toast text meets the contrast minimum against the toast surface.'
      },
      {
        criterion: '4.1.3',
        status: 'author',
        note: 'Put toasts in a live region so they are announced: role="alert" with aria-live="assertive" as in the examples, or role="status" with aria-live="polite" for less urgent messages.'
      },
      {
        criterion: '2.2.1',
        status: 'partial',
        note: 'Toasts auto-hide after 5s by default; turn autohide off, or set a longer delay, for messages users must be able to finish reading.'
      }
    ]
  },
  {
    component: 'components/accordion',
    criteria: [
      {
        criterion: '2.1.1',
        status: 'built-in',
        note: 'Each header is a native summary element, so Enter and Space toggle its panel and Tab reaches every header. Arrow, Home and End keys do not move between headers.'
      },
      {
        criterion: '4.1.2',
        status: 'partial',
        note: 'The browser exposes each header and its expanded state from the native details and summary elements. GAP: the header is not exposed as a button with aria-controls, and the panel is not a labelled region.'
      },
      {
        criterion: '1.3.1',
        status: 'partial',
        note: 'A bare summary element is not a heading. Wrap the label in an h2–h6 inside the summary, as the example with headings does, so the sections stay reachable by heading navigation.'
      },
      {
        criterion: '2.4.7',
        status: 'built-in',
        note: 'The header draws a focus ring on :focus-visible, so keyboard focus is visible while a mouse click leaves it alone.'
      },
      {
        criterion: '1.4.3',
        status: 'built-in',
        note: 'Header text meets the contrast minimum in both the closed and the open state.'
      }
    ]
  },
  {
    component: 'components/alert',
    criteria: [
      {
        criterion: '1.4.3',
        status: 'built-in',
        note: 'Alert text meets the contrast minimum against each contextual background.'
      },
      {
        criterion: '4.1.3',
        status: 'author',
        note: 'The docs examples carry role=alert; dynamically injected alerts must add it (or an aria-live region) themselves.'
      },
      {
        criterion: '4.1.2',
        status: 'partial',
        note: 'The dismiss button gets its accessible name from the aria-label you give it, as in the examples.'
      }
    ]
  }
]
