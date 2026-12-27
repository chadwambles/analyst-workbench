// What had the focus is gone, so it goes to the page. On a phone, the list of items is
// a page of its own beside the <main>, and only one of the two shows.
export function focusPage() {
  [...document.querySelectorAll('main, [role="main"]')]
    .find((page) => page.getClientRects().length > 0)
    ?.focus({ preventScroll: true });
}
