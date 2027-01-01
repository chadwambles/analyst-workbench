import { showWhole } from './useWholeFocus.js';

// Opens the folded section that a field is in.
export function unfoldAround(field) {
  field
    ?.closest('[hidden]')
    ?.closest('section')
    .querySelector('[data-fold][aria-expanded="false"]')
    ?.click();
}

// Goes to a button of a tool, or to a folded section, by its data-place. It opens.
export function goToPlace(page, place) {
  const button = page.querySelector(`[data-place="${CSS.escape(place)}"]`);
  // It can still be on its way, such as the causes of a formula that was just pasted.
  if (!button) return;
  unfoldAround(button);
  if (button.matches('[data-fold][aria-expanded="false"]')) button.click();
  button.focus();
  // What just opened under it, too. The button wins when both don't fit.
  const whole = button.closest('[data-whole]');
  if (whole) showWhole(whole);
  showWhole(button);
}

// Puts the cursor at the start of a line of a field with several, and scrolls to it.
export function goToLine(field, line) {
  const before = field.value.split('\n').slice(0, line - 1);
  const place = before.reduce((sum, { length }) => sum + length + 1, 0);
  field.setSelectionRange(place, place);
  const height = parseFloat(getComputedStyle(field).lineHeight);
  field.scrollTop = Math.max(0, (line - 3) * height);
  field.scrollLeft = 0;
}

// Puts the cursor in front of a character. The field scrolls to it by itself.
export const goToCharacter = (field, at) => field.setSelectionRange(at, at);

// Puts the cursor in a field of the page. fieldId: the id of the row or the item, and
// the part. What the field waits in unfolds first: its row, or its section.
export function goToField(page, fieldId) {
  const find = () =>
    page.querySelector(`[data-field-id="${CSS.escape(fieldId)}"]`);
  if (!find()) {
    const row = [...page.querySelectorAll('[data-row]')].find(({ dataset }) =>
      fieldId.startsWith(`${dataset.row}-`),
    );
    const closed = row
      ? row.querySelectorAll('[data-number][aria-expanded="false"]')
      : page.querySelectorAll(
          '[data-fields] [data-fold][aria-expanded="false"]',
        );
    for (const button of closed) button.click();
  }
  const field = find();
  unfoldAround(field);
  field.focus();
  showWhole(field);
}
