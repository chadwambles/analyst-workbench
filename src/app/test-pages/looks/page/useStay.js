import { useRef, useState } from 'react';
import { useAfterPress } from '../../../../lib/useAfterPress.js';

// Whether the visitor is in a part of the page, such as a row. It ends once they have
// gone somewhere else, and a press on the way there is over. What goes away then
// can't move a button from under the mouse. Returns [isIn, props for the element].
export function useStay(onLeave) {
  const ref = useRef(null);
  const afterPress = useAfterPress(ref);
  const [isIn, setIsIn] = useState(false);
  return [
    isIn,
    {
      ref,
      onFocus: () => setIsIn(true),
      onBlur({ target, relatedTarget }) {
        const isInside = () => ref.current?.contains(document.activeElement);
        // They went to another program, and come back to the same field.
        if (document.activeElement === target) return;
        if (ref.current.contains(relatedTarget)) return;
        afterPress(() => {
          if (isInside()) return;
          setIsIn(false);
          onLeave();
        });
      },
    },
  ];
}
