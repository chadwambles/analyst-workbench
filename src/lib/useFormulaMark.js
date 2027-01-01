import { useState } from 'react';

const NONE = [];

// What is marked in a formula, one thing at a time: { id, marks }, with marks as
// [{ from, to }]. went: { marks, place } or { at }, from a button that goes to a part or a
// character of the formula. place: the id of what it went to. See goTo in SheetTool. text: the formula. In another text the
// places mean nothing, so the mark goes when it changes. what: the word for that text.
export function useFormulaMark(went, text, what = 'formula') {
  const [last, setMarked] = useState(null);
  const marked = last?.text === text ? last : null;
  const [said, setSaid] = useState('');
  const [seen, setSeen] = useState(went);
  // What the box brings into view: { at, isWhole }.
  const [show, setShow] = useState(null);

  // inText: the text that the places are in, when it only just changed.
  function mark(id, marks, inText = text) {
    const [{ from, to }] = marks;
    setMarked({ id, marks, text: inText });
    setShow({ at: from, isWhole: true });
    const place =
      to - from === 1
        ? `character ${from + 1}`
        : `characters ${from + 1} to ${to}`;
    setSaid(
      marks.length === 1
        ? `Marked in the ${what}, ${place}.`
        : `Marked in ${marks.length} places in the ${what}, first at character ${from + 1}.`,
    );
  }
  if (went !== seen) {
    setSeen(went);
    if (went?.marks?.length > 0) mark(went.place ?? 'went', went.marks);
    else if (went?.at !== undefined) setShow({ at: went.at });
  }

  return {
    id: marked?.id,
    marks: marked?.marks ?? NONE,
    said: marked || last === null ? said : '',
    show,
    set: mark,
    // The same one again takes it away.
    press(id, marks) {
      if (marked?.id !== id) return mark(id, marks);
      setMarked(null);
      setSaid('Nothing is marked.');
    },
    clear() {
      setMarked(null);
      setSaid('');
    },
  };
}
