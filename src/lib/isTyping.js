// Whether the visitor is in a field right now. Something that finishes by itself
// must not take the focus then, or what is typed next goes nowhere. A button that
// opens a file holds a field too, and nobody types in that one.
export const isTyping = () =>
  document.activeElement?.matches(
    'input:not([type="file"]), textarea, select',
  ) ?? false;
