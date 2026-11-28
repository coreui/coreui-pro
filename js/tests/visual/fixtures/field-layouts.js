/*!
 * The layouts a form field puts a control and its messages in, shared by the
 * specs that ask which message shows.
 * Copyright 2026 The Bootstrap Authors
 * Licensed under MIT (https://github.com/twbs/bootstrap/blob/main/LICENSE)
 */

export const fieldLayouts = feedback => ({
  'next to the control': `<input class="form-control" data-test required>${feedback}`,
  'after a frame': `<div class="form-control-group"><input class="form-control" data-test required></div>${feedback}`,
  'after an input group': `<div class="input-group"><span class="input-group-text">@</span><input class="form-control" data-test required></div>${feedback}`,
  'after a floating label': `<div class="form-floating"><input class="form-control" id="floatingAlone" placeholder="Name" data-test required><label for="floatingAlone">Name</label></div>${feedback}`,
  'after a floating label holding a select': `<div class="form-floating"><select class="form-select" id="floatingSelect" data-test required><option value="">Pick</option><option value="a">A</option></select><label for="floatingSelect">Pick</label></div>${feedback}`,
  'after an input group with a floating label': `<div class="input-group"><span class="input-group-text">@</span><div class="form-floating"><input class="form-control" id="floating" placeholder="Name" data-test required><label for="floating">Name</label></div></div>${feedback}`,
  'after an input group holding a select': `<div class="input-group"><span class="input-group-text">@</span><select class="form-select" data-test required><option value="">Pick</option><option value="a">A</option></select></div>${feedback}`,
  'in the content of a check': `<input class="check" type="checkbox" id="check" data-test required><div class="form-field-content"><label for="check">Agree</label><small class="form-text">Required.</small>${feedback}</div>`,
  'in the content of a radio': `<input class="radio" type="radio" name="plan" id="radio" data-test required><div class="form-field-content"><label for="radio">Basic</label>${feedback}</div>`,
  'in the content of a switch': `<input class="switch" type="checkbox" role="switch" id="switch" data-test required><div class="form-field-content"><label for="switch">Subscribe</label>${feedback}</div>`
})
