// The script of the downloaded web page. It draws with the same files as the site, and
// everything typed is only ever set as text. See bundle.js for how it gets in the page.
import { dayOf } from '../dates.js';
import { lay } from '../draw/lay.js';
import { HAS_BOX, notesOf, zoomOf } from '../draw/notes.js';
import { boxesOf, lineHeight } from '../draw/paper.js';
import { NARROW, NO_TITLE } from '../draw/text.js';
import {
  centerOf,
  dayAt,
  firstInView,
  isInView,
  placeOf,
  scrollFor,
} from '../draw/view.js';

const find = (id) => document.getElementById(id);
const { scene, layout: firstLayout } = JSON.parse(find('data').textContent);
const box = find('box');
const FACTOR = 1.5; // Of one press on plus or minus.

const state = {
  layout: firstLayout,
  zoom: null,
  isToday: scene.isToday,
  openId: null,
  lastId: null,
  step: 0,
};
let drawing = null;
let middle = null; // What was in the middle when the visitor last moved.
let put = null; // Where the box was put, so that its own scroll doesn't count.

const pen = document.createElement('canvas').getContext('2d');
const widths = new Map();
function measure(text, isBold) {
  const key = `${isBold ? 'b' : ' '}${text}`;
  if (!widths.has(key)) {
    pen.font = `${isBold ? 600 : 400} 14px ${getComputedStyle(document.body).fontFamily}`;
    // As wide in any size. The style of the page draws it like this too.
    pen.textRendering = 'geometricPrecision';
    widths.set(key, pen.measureText(text).width);
  }
  return widths.get(key);
}

const todayNumber = () => {
  const now = new Date();
  return dayOf(now.getFullYear(), now.getMonth() + 1, now.getDate());
};
let today = todayNumber();

function add(parent, tag, { text, className, ...more } = {}) {
  const one = document.createElement(tag);
  if (text !== undefined) one.textContent = text;
  if (className) one.className = className;
  for (const [name, value] of Object.entries(more)) {
    if (value !== undefined && value !== false) one.setAttribute(name, value);
  }
  parent.append(one);
  return one;
}

const isNarrow = () => window.innerWidth < NARROW;
const hasBox = () => HAS_BOX.includes(state.layout);

function show(parent, own, event) {
  const { look, kind, lines, stick, kids, shift } = own;
  if (own.event) {
    const { id, label } = own.event;
    const one = add(parent, 'div', { className: 'event', 'data-event': id });
    if (own.color) one.dataset.color = own.color;
    if (id === state.openId) one.classList.add('on');
    for (const kid of kids) show(one, kid, { id, label });
    if (hasBox()) one.addEventListener('click', () => press(id));
    else one.classList.add('plain');
    return;
  }
  const isPressed = own.isMark && hasBox();
  const classes = [
    own.isMark && 'mark',
    look,
    kind,
    stick && 'stick',
    own.isPale && 'pale',
  ];
  const one = add(parent, isPressed ? 'button' : 'div', {
    dir: lines ? 'auto' : undefined,
    className: classes.filter(Boolean).join(' '),
  });
  const px = (name, value) => {
    if (value !== undefined) one.style[name] = `${value}px`;
  };
  px('left', stick ? stick.left : own.x);
  px('top', stick ? stick.top : own.y);
  if (!lines) px('height', own.height);
  if (!lines) px('width', own.width);
  if (lines) px('lineHeight', lineHeight(kind, isNarrow()));
  if (shift) px('marginLeft', shift);
  if (own.color) one.dataset.color = own.color;
  if (isPressed) {
    one.type = 'button';
    one.tabIndex = event.id === activeId() ? 0 : -1;
    one.setAttribute('aria-label', event.label);
  } else if (own.isMark || (own.isHidden && hasBox())) {
    one.setAttribute('aria-hidden', 'true');
  }
  if (lines) one.textContent = lines.join('\n');
  else for (const kid of kids ?? []) show(one, kid, event);
}

function activeId() {
  const { events } = drawing;
  const isThere = events.some(({ id }) => id === state.lastId);
  return (
    (isThere ? state.lastId : null) ??
    firstInView(drawing, box) ??
    events[0]?.id
  );
}

// Draws again. held: see placeOf.
function draw({ held = null, isNew = false } = {}) {
  const options = {
    ...{ layout: state.layout, zoom: state.zoom, today, measure },
    ...{ width: box.clientWidth, height: box.clientHeight },
    isNarrow: isNarrow(),
  };
  drawing = lay({ ...scene, isToday: state.isToday }, options);
  // The names of what can be pressed say all there is to say.
  fill();
  // Back in the layout where the visitor last moved, the day is more exact.
  const isBack = !drawing.isDown && middle?.layout === state.layout;
  const isOther = isNew && !isBack;
  const place = placeOf(drawing, box, { held, middle, isOther });
  if (place) moveTo(place);
  if (!middle) remember();
  about();
}
function fill() {
  const { clientWidth: width } = box;
  const hadFocus = box.contains(document.activeElement)
    ? document.activeElement.closest('[data-event]')?.dataset.event
    : null;
  const canvas = document.createElement('div');
  canvas.className = 'canvas';
  canvas.style.width = drawing.isDown ? '100%' : `${drawing.width}px`;
  canvas.style.height = `${drawing.height}px`;
  state.step = Math.floor(box.scrollLeft / Math.max(1, width));
  const boxes = boxesOf(drawing, {
    view: { from: (state.step - 1) * width, to: (state.step + 3) * width },
    alwaysId: state.lastId,
    isNarrow: isNarrow(),
  });
  for (const one of boxes) show(canvas, one);
  box.replaceChildren(canvas);
  if (hadFocus) markOf(hadFocus)?.focus({ preventScroll: true });
}
const markOf = (id) =>
  [...box.querySelectorAll('[data-event]')]
    .find((one) => one.dataset.event === id)
    ?.querySelector('button');

// The buttons and the lines that depend on the drawing.
function about() {
  const { canZoom, canZoomIn, canZoomOut } = zoomOf(drawing);
  find('zoom').hidden = !canZoom;
  find('in').setAttribute('aria-disabled', String(!canZoomIn));
  find('out').setAttribute('aria-disabled', String(!canZoomOut));
  find('go').hidden = !drawing.today || isInView(drawing, drawing.today, box);
  // Outside the dates there is nothing to show.
  const all = [...scene.events, ...scene.eras];
  find('today').hidden = !(
    today >= Math.min(...all.map(({ from }) => from)) &&
    today <= Math.max(...all.map(({ to }) => to))
  );
  find('today').setAttribute('aria-pressed', String(state.isToday));
  const notes = find('notes');
  const lines = notesOf(drawing, {
    layout: state.layout,
    isNarrow: isNarrow(),
  });
  if (notes.textContent === lines.join('')) return;
  notes.replaceChildren();
  for (const text of lines) add(notes, 'span', { text });
}

function remember() {
  middle = { ...centerOf(drawing, box), layout: state.layout };
}
function moveTo(place) {
  box.scrollTo({ ...place, behavior: 'instant' });
  put = { left: box.scrollLeft, top: box.scrollTop };
  const step = Math.floor(box.scrollLeft / Math.max(1, box.clientWidth));
  if (step !== state.step) fill();
  about();
}
function bring(one, isMiddle) {
  const place = scrollFor(drawing, one, box, isMiddle);
  if (place) moveTo(place);
  remember();
}
function toEnd(isLast) {
  moveTo({
    left: isLast ? box.scrollWidth : 0,
    top: isLast && drawing.isDown ? box.scrollHeight : 0,
  });
  remember();
}

function changeZoom(to, at = box.clientWidth / 2) {
  if (drawing.most === undefined) return;
  const held = drawing.isDown
    ? { id: (middle ?? centerOf(drawing, box)).id }
    : { day: dayAt(drawing, box.scrollLeft + at), at };
  state.zoom =
    to === null || to <= drawing.least ? null : Math.min(to, drawing.most);
  close();
  draw({ held });
}
const zoomBy = (factor, at) => changeZoom(drawing.zoom * factor, at);

// The details of an event, over the part of the paper where it isn't.
function press(id) {
  state.lastId = id;
  state.openId = id;
  const event = drawing.events.find((one) => one.id === id);
  if (isNarrow()) bring(event);
  fill();
  const { mark } = event;
  const details = find('details');
  details.replaceChildren();
  details.setAttribute('aria-label', event.name || NO_TITLE);
  const words = add(details, 'div', { className: 'about', tabindex: '0' });
  add(words, 'p', {
    text: event.name || NO_TITLE,
    className: 'name',
    dir: 'auto',
  });
  add(words, 'p', { text: event.when });
  const lane = scene.lanes.find((one) => one.id === event.lane);
  const era = scene.eras.find((one) => one.id === event.era);
  for (const text of [
    event.took,
    lane && `Lane: ${lane.name}`,
    era && `Era: ${era.name}`,
  ]) {
    if (text) add(words, 'p', { text, className: 'fact', dir: 'auto' });
  }
  if (event.detail) add(words, 'p', { text: event.detail, dir: 'auto' });
  add(details, 'button', { text: 'Close', type: 'button' }).addEventListener(
    'click',
    closeAndBack,
  );
  const x = mark.x + mark.width / 2 - box.scrollLeft;
  const y = mark.y + mark.height / 2 - box.scrollTop;
  details.classList.toggle('left', x > box.clientWidth / 2);
  details.classList.toggle('low', y <= box.clientHeight / 2);
  details.hidden = false;
  if (words.scrollHeight <= words.clientHeight)
    words.removeAttribute('tabindex');
  details.focus({ preventScroll: true });
}
function close() {
  if (!state.openId) return false;
  find('details').hidden = true;
  state.openId = null;
  return true;
}
function closeAndBack() {
  const id = state.openId;
  if (!close()) return;
  fill();
  (markOf(id) ?? box).focus({ preventScroll: true });
}

function handleKey(event) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const id = event.target.closest('[data-event]')?.dataset.event;
  const { events } = drawing;
  const at = events.findIndex((one) => one.id === id);
  const to =
    id &&
    {
      ArrowLeft: at - 1,
      ArrowUp: at - 1,
      ArrowRight: at + 1,
      ArrowDown: at + 1,
      Home: 0,
      End: events.length - 1,
    }[event.key];
  if (to !== undefined && to !== '' && to !== null) {
    event.preventDefault();
    const next = events[Math.max(0, Math.min(events.length - 1, to))];
    state.lastId = next.id;
    bring(next);
    fill();
    markOf(next.id)?.focus({ preventScroll: true });
    return;
  }
  const { canZoom, canZoomIn, canZoomOut } = zoomOf(drawing);
  const does = {
    '+': canZoomIn && (() => zoomBy(FACTOR)),
    '=': canZoomIn && (() => zoomBy(FACTOR)),
    '-': canZoomOut && (() => zoomBy(1 / FACTOR)),
    0: canZoom && (() => changeZoom(null)),
    Home: () => toEnd(false),
    End: () => toEnd(true),
  }[event.key];
  if (!does) return;
  event.preventDefault();
  does();
}

function handleScroll() {
  const isPut =
    put !== null &&
    Math.abs(box.scrollLeft - put.left) < 2 &&
    Math.abs(box.scrollTop - put.top) < 2;
  if (!isPut) {
    put = null;
    remember();
  }
  const step = Math.floor(box.scrollLeft / Math.max(1, box.clientWidth));
  if (step !== state.step) fill();
  about();
}

// Two fingers zoom, and Ctrl or Cmd with the wheel.
let pinch = null;
const spread = ([one, other]) =>
  Math.hypot(one.clientX - other.clientX, one.clientY - other.clientY);
const fromLeft = (x) => x - box.getBoundingClientRect().left;
const isZoomed = () => drawing.most !== undefined;
function listen() {
  const active = { passive: false };
  box.addEventListener('scroll', handleScroll);
  box.addEventListener('keydown', handleKey);
  box.addEventListener(
    'wheel',
    (event) => {
      if (!(event.ctrlKey || event.metaKey) || !isZoomed()) return;
      event.preventDefault();
      const by = Math.max(-60, Math.min(60, event.deltaY));
      zoomBy(Math.exp(-by / 200), fromLeft(event.clientX));
    },
    active,
  );
  box.addEventListener(
    'touchstart',
    ({ touches }) => {
      const isTwo = touches.length === 2 && isZoomed();
      pinch = isTwo ? { spread: spread(touches), zoom: drawing.zoom } : null;
    },
    active,
  );
  box.addEventListener(
    'touchmove',
    (event) => {
      const { touches } = event;
      if (!pinch || touches.length !== 2) return;
      event.preventDefault();
      changeZoom(
        (pinch.zoom * spread(touches)) / pinch.spread,
        fromLeft((touches[0].clientX + touches[1].clientX) / 2),
      );
    },
    active,
  );
  find('in').addEventListener('click', () => {
    if (zoomOf(drawing).canZoomIn) zoomBy(FACTOR);
  });
  find('out').addEventListener('click', () => {
    if (zoomOf(drawing).canZoomOut) zoomBy(1 / FACTOR);
  });
  find('fit').addEventListener('click', () => changeZoom(null));
  find('layout').addEventListener('change', ({ target }) => {
    close();
    state.layout = target.value;
    box.dataset.layout = target.value;
    draw({ isNew: true });
  });
  find('today').addEventListener('click', () => {
    state.isToday = !state.isToday;
    draw();
  });
  find('go').addEventListener('click', () => {
    box.focus({ preventScroll: true });
    bring(drawing.today, true);
  });
  find('details').addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeAndBack();
  });
  new ResizeObserver(() => {
    if (box.clientWidth > 0) draw();
  }).observe(box);
  // It moves with the day, also in a page that stays open.
  setInterval(() => {
    if (today === todayNumber()) return;
    today = todayNumber();
    draw();
  }, 60_000);
}

document.documentElement.classList.add('works');
find('layout').value = state.layout;
box.dataset.layout = state.layout;
draw();
listen();
