import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  centerOf,
  dayAt,
  firstInView,
  isInView,
  placeOf,
  scrollFor,
} from './draw/view.js';

const NARROW = '(max-width: 699.98px)';
const FACTOR = 1.5; // Of one press on plus or minus.

// Zooming and moving in the box around the drawing. draw(room, zoom): the drawing for a
// box of that size, the same function until something in it changes. layout: its name.
// When it changes, the event in the middle of the view stays there.
export function useView(draw, layout) {
  const boxRef = useRef(null);
  const [room, setRoom] = useState({ width: 0, height: 0, isNarrow: false });
  const [zoom, setZoom] = useState(null);
  // Which part of a wide drawing is on the page, in steps of the width of the box.
  const [step, setStep] = useState(0);
  const [isTodayIn, setIsTodayIn] = useState(true);
  const [firstId, setFirstId] = useState(null);
  // What was in the middle when the visitor last moved: { id, day, layout }. A place where the
  // box was put by itself doesn't count, or it would drift.
  const middle = useRef(null);
  const put = useRef(null);
  // { id } of the event to keep in the middle when it runs down, or { day, at } to keep in place in the next drawing, at so many pixels from the edge.
  const held = useRef(null);

  const drawing = useMemo(
    () => (room.width > 0 ? draw(room, zoom) : null),
    [draw, room, zoom],
  );
  const latest = useRef(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const measure = () =>
      setRoom((last) => {
        const { clientWidth: width, clientHeight: height } = box;
        const isNarrow = window.matchMedia(NARROW).matches;
        return last.width === width &&
          last.height === height &&
          last.isNarrow === isNarrow
          ? last
          : { width, height, isNarrow };
      });
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(box);
    return () => watcher.disconnect();
  }, []);

  function look() {
    const box = boxRef.current;
    const { drawing: now } = latest.current;
    if (!now) return;
    setStep(Math.floor(box.scrollLeft / Math.max(1, box.clientWidth)));
    setIsTodayIn(isInView(now, now.today, box));
    setFirstId(firstInView(now, box));
  }

  function moveTo(place) {
    const box = boxRef.current;
    box.scrollTo({ ...place, behavior: 'instant' });
    put.current = { left: box.scrollLeft, top: box.scrollTop };
    look();
  }

  function remember() {
    const { drawing: now, layout: name } = latest.current;
    middle.current = { ...centerOf(now, boxRef.current), layout: name };
  }

  // After each new drawing, the box shows the same part of it.
  const { width, height, zoom: drawnZoom, start } = drawing ?? {};
  const lastLayout = useRef(layout);
  useLayoutEffect(() => {
    latest.current = { drawing, layout };
  });
  useLayoutEffect(() => {
    const { drawing: now } = latest.current;
    if (!now) return;
    const box = boxRef.current;
    // Back in the layout where the visitor last moved, the day is more exact than the
    // event.
    const isBack = !now.isDown && middle.current?.layout === layout;
    const isOther = lastLayout.current !== layout && !isBack;
    lastLayout.current = layout;
    const place = placeOf(now, box, {
      held: held.current,
      middle: middle.current,
      isOther,
    });
    held.current = null;
    if (place) moveTo(place);
    else look();
    if (!middle.current) remember();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- moveTo reads refs only.
  }, [layout, width, height, drawnZoom, start, room]);

  function handleScroll() {
    const box = boxRef.current;
    const { left, top } = put.current ?? {};
    const isPut =
      Math.abs(box.scrollLeft - left) < 2 && Math.abs(box.scrollTop - top) < 2;
    // The last one comes after the drawing went away.
    if (!latest.current.drawing) return;
    if (!isPut) {
      put.current = null;
      remember();
    }
    look();
  }

  // to: a zoom, or null for all of it. at: what stays in place, in pixels from the left
  // of the box.
  function changeZoom(to, at = boxRef.current.clientWidth / 2) {
    const { drawing: now } = latest.current;
    if (now?.most === undefined) return;
    const next = to === null || to <= now.least ? null : Math.min(to, now.most);
    held.current = now.isDown
      ? { id: (middle.current ?? centerOf(now, boxRef.current)).id }
      : { day: dayAt(now, boxRef.current.scrollLeft + at), at };
    flushSync(() => setZoom(next));
    // With the same zoom there was no new drawing to use it.
    held.current = null;
  }
  const zoomBy = (factor, at) =>
    changeZoom(latest.current.drawing.zoom * factor, at);

  // These have to stop the browser from zooming the page, which React's own can't.
  useEffect(() => {
    const box = boxRef.current;
    let pinch = null;
    const spread = ([one, other]) =>
      Math.hypot(one.clientX - other.clientX, one.clientY - other.clientY);
    const middleOf = ([one, other]) =>
      (one.clientX + other.clientX) / 2 - box.getBoundingClientRect().left;
    const canZoom = () => latest.current.drawing?.most !== undefined;
    function handleWheel(event) {
      if (!(event.ctrlKey || event.metaKey) || !canZoom()) return;
      event.preventDefault();
      // A mouse gives large steps, and a trackpad many small ones.
      const by = Math.max(-60, Math.min(60, event.deltaY));
      const { left } = box.getBoundingClientRect();
      zoomBy(Math.exp(-by / 200), event.clientX - left);
    }
    function handleStart({ touches }) {
      pinch =
        touches.length === 2 && canZoom()
          ? { spread: spread(touches), zoom: latest.current.drawing.zoom }
          : null;
    }
    function handleMove(event) {
      if (!pinch || event.touches.length !== 2) return;
      event.preventDefault();
      changeZoom(
        (pinch.zoom * spread(event.touches)) / pinch.spread,
        middleOf(event.touches),
      );
    }
    const all = [
      ['wheel', handleWheel],
      ['touchstart', handleStart],
      ['touchmove', handleMove],
    ];
    for (const [name, call] of all) {
      box.addEventListener(name, call, { passive: false });
    }
    return () => {
      for (const [name, call] of all) box.removeEventListener(name, call);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- They read refs only.
  }, []);

  return {
    boxRef,
    drawing,
    isNarrow: room.isNarrow,
    view: { from: (step - 1) * room.width, to: (step + 3) * room.width },
    isTodayIn,
    firstId,
    onScroll: handleScroll,
    zoomIn: () => zoomBy(FACTOR),
    zoomOut: () => zoomBy(1 / FACTOR),
    fit: () => changeZoom(null),
    // Brings an event, or today, in view. Without isMiddle no further than needed.
    show(one, isMiddle) {
      const place = scrollFor(
        latest.current.drawing,
        one,
        boxRef.current,
        isMiddle,
      );
      if (place) moveTo(place);
      remember();
    },
    toEnd(isLast) {
      const box = boxRef.current;
      moveTo({
        left: isLast ? box.scrollWidth : 0,
        top: isLast && latest.current.drawing.isDown ? box.scrollHeight : 0,
      });
      remember();
    },
  };
}
