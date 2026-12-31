import Button from './Button.jsx';

// "Copy what was found", for the ResultBox of "What was found". found: { text, line }, where
// line says if the copy has values, before anybody presses. Nothing when there is no line.
// The text can be a lot of work, so it is only asked for at the press.
export function copyFound({ id, found, copy }) {
  if (!found.line) return {};
  const lineId = `${id}-copy-line`;
  return {
    actions: (
      <Button
        variant="quiet"
        once
        aria-describedby={lineId}
        onClick={() => copy(found.text, 'list of what was found')}
      >
        Copy what was found
      </Button>
    ),
    hint: <span id={lineId}>{found.line}</span>,
    summary: found.line,
  };
}
