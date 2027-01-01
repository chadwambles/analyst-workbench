import { useId, useLayoutEffect, useRef } from 'react';
import styles from './FormulaBox.module.css';

// The text in pieces, with a kind for each that is marked: [{ text, kind, isFirst }].
function piecesOf(text, marks, wrong) {
  const places = [
    ...(wrong ? [{ ...wrong, kind: 'wrong' }] : []),
    ...marks
      .map((mark) => ({ ...mark, kind: mark.isQuiet ? 'quiet' : 'mark' }))
      .toSorted((a, b) => (a.kind === 'quiet') - (b.kind === 'quiet')),
  ];
  const cuts = [
    ...new Set([
      0,
      text.length,
      ...places.flatMap(({ from, to }) => [from, to]),
    ]),
  ].toSorted((a, b) => a - b);
  return cuts.slice(0, -1).map((from, index) => ({
    from,
    text: text.slice(from, cuts[index + 1]),
    kind: places.find((one) => one.from <= from && one.to > from)?.kind,
  }));
}

// A field for a formula that can mark parts of it. A textarea can't mark its own text, so
// the same text lies behind it, unseen, with the marks. That copy also gives the field
// its height, and the box around both scrolls.
// marks: [{ from, to, isQuiet }]. isQuiet: only a thin line under it. wrong: { from, to, words }, the place of a problem. show:
// { at }, a character to bring into view in the box. A new object each time.
// isText: for text and not a formula, in a box that shows more lines. The browser is asked
// not to check, translate or improve it, because that can send it away.
// Firefox would stop at a box that scrolls, so Tab skips it.
// onTooLong: gets whether more was typed or pasted than fits. Then nothing changes.
export default function FormulaBox({
  fieldId,
  id,
  value,
  onChange,
  onTooLong,
  limit,
  example,
  marks = [],
  wrong = null,
  show,
  isText = false,
  describedBy,
}) {
  const boxRef = useRef(null);
  const wrongId = useId();
  // The visitor's own page doesn't move, only what is in the box.
  useLayoutEffect(() => {
    if (!show) return;
    const box = boxRef.current;
    const spans = [...box.querySelectorAll('[data-from]')];
    const span =
      spans.findLast(({ dataset }) => Number(dataset.from) <= show.at) ??
      spans[0];
    // An empty box has nothing to go to.
    if (!span) return;
    const sheet = span.parentElement;
    const line = parseFloat(getComputedStyle(sheet).lineHeight);
    const range = document.createRange();
    const node = span.firstChild;
    const place = Math.min(show.at - Number(span.dataset.from), node.length);
    range.setStart(node, place);
    range.setEnd(node, Math.min(place + 1, node.length));
    const top =
      range.getBoundingClientRect().top - sheet.getBoundingClientRect().top;
    const last = spans.findLast(({ dataset }) => 'mark' in dataset) ?? span;
    const end = show.isWhole
      ? last.getBoundingClientRect().bottom - sheet.getBoundingClientRect().top
      : top + line;
    if (top < box.scrollTop || end > box.scrollTop + box.clientHeight)
      box.scrollTop = Math.max(0, top - line);
  }, [show]);

  return (
    <div
      ref={boxRef}
      className={`${styles.box} ${isText ? styles.isText : ''}`}
      data-ring
      tabIndex={-1}
    >
      <div className={styles.sheet}>
        <div className={styles.copy} aria-hidden="true" data-not-counted>
          {piecesOf(value, marks, wrong).map(({ from, text, kind }) => (
            <span
              key={from}
              data-from={from}
              data-mark={kind === 'mark' ? '' : undefined}
              data-quiet={kind === 'quiet' ? '' : undefined}
              className={kind && styles[kind]}
            >
              {text}
            </span>
          ))}
          {/* So that an empty last line has a height too. */}
          {'\u200b'}
        </div>
        <textarea
          id={id}
          data-field-id={fieldId}
          className={styles.field}
          value={value}
          placeholder={example}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          {...(isText && { translate: 'no', writingsuggestions: 'false' })}
          aria-invalid={wrong ? true : undefined}
          aria-describedby={
            [wrong && wrongId, describedBy].filter(Boolean).join(' ') ||
            undefined
          }
          onChange={({ target }) => {
            const isTooLong = target.value.length > limit;
            onTooLong(isTooLong);
            if (!isTooLong) onChange(target.value);
          }}
        />
      </div>
      {wrong && (
        <span id={wrongId} className={styles.unseen}>
          {wrong.words}
        </span>
      )}
    </div>
  );
}
