import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import { useReportFound } from '../../components/foundRows.js';
import Menu from '../../components/Menu.jsx';
import Sign from '../../components/Sign.jsx';
import { measureExactly, useFont } from '../../lib/drawing.js';
import Details from './Details.jsx';
import { lay } from './draw/lay.js';
import { HAS_BOX, notesOf, zoomOf } from './draw/notes.js';
import { sceneOf } from './draw/scene.js';
import { openRows, sheet } from './logic.js';
import Paper from './Paper.jsx';
import { rememberView } from './shown.js';
import theme from './Theme.module.css';
import styles from './Timeline.module.css';
import { useToday } from './useToday.js';
import { useView } from './useView.js';

const { layout: LAYOUTS, theme: THEMES } = sheet.fields;
const ABOUT_NARROW = {
  horizontal: 'Top to bottom on a small screen, to scale',
  swimlane: 'One lane under the other',
  zigzag: 'Top to bottom, with all details',
};
const ABOUT = {
  horizontal: 'Left to right, to scale',
  vertical: 'Top to bottom, with all details',
  swimlane: 'A row for each lane, to scale',
  zigzag: 'Left and right in turns',
  storyline: 'A chapter for each era',
  spine: 'One column, like a page in a book',
};
const hasBox = (layout) => HAS_BOX.includes(layout);

const EMPTY =
  'Your timeline shows here once an event has a date. A year is enough.';

const Sample = ({ name }) => (
  <span className={`${theme.paper} ${styles.sample}`} data-theme={name}>
    <span className={styles.sampleBar} />
  </span>
);

function Legend({ lanes }) {
  const colored = lanes.filter(({ color }) => color);
  if (colored.length === 0) return null;
  return (
    <ul className={styles.legend} aria-label="Colors of the lanes" data-own>
      {colored.map(({ id, name, color }) => (
        <li key={id} data-color={color}>
          {name}
        </li>
      ))}
    </ul>
  );
}

// R10 to R12. Not there before the first event, so that a new one starts at its table.
export default function Timeline(props) {
  useReportFound(openRows(props.item));
  return props.item.events.length > 0 ? <Drawn {...props} /> : null;
}

function Drawn({ item: timeline, change, goTo }) {
  const font = useFont(); // Changes once the text can be measured.
  const today = useToday();
  const scene = useMemo(() => sceneOf(timeline), [timeline]);
  const { layout } = timeline;
  const hasEvents = scene.events.length > 0;
  const draw = useCallback(
    (room, zoom) =>
      lay(scene, { ...room, layout, zoom, today, measure: measureExactly }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Measures again with the font.
    [scene, layout, today, font],
  );
  const {
    boxRef,
    drawing,
    isNarrow,
    view,
    isTodayIn,
    firstId,
    onScroll,
    zoomIn,
    zoomOut,
    fit,
    show,
    toEnd,
  } = useView(draw, layout);
  const [isOpen, setIsOpen] = useState(true);
  const bodyId = useId();
  const [openId, setOpenId] = useState(null);
  const [lastId, setLastId] = useState(null);

  const events = drawing?.events ?? [];
  const opened = hasBox(layout) && events.find(({ id }) => id === openId);
  // It closes when its event leaves the drawing, such as while its date is typed, and
  // doesn't come back by itself, because it takes the focus.
  if (openId && drawing && !opened) setOpenId(null);
  const active =
    events.find(({ id }) => id === lastId) ??
    events.find(({ id }) => id === firstId) ??
    events[0];

  // What is on screen, for a picture of it.
  useEffect(() =>
    rememberView(timeline.id, () => {
      const { scrollLeft: left, scrollTop: top } = boxRef.current;
      const { clientWidth: width, clientHeight: height } = boxRef.current;
      const zoom = drawing?.most === undefined ? null : drawing.zoom;
      return { left, top, width, height, isNarrow, zoom };
    }),
  );

  const markOf = (id) =>
    boxRef.current.querySelector(`[data-event="${CSS.escape(id)}"] > button`);
  function focusOn(event) {
    flushSync(() => setLastId(event.id));
    show(event);
    markOf(event.id).focus({ preventScroll: true });
  }

  const press = useRef(null);
  useLayoutEffect(() => {
    press.current = (id) => {
      setLastId(id);
      if (hasBox(layout)) {
        setOpenId(id);
        // Not under the details, which take half of a small screen.
        if (isNarrow) show(events.find((event) => event.id === id));
      } else goTo({ row: id, part: 'name' });
    };
  });
  const [on] = useState(() => ({ press: (id) => press.current(id) }));

  function closeDetails() {
    const id = openId;
    flushSync(() => setOpenId(null));
    const mark = id && markOf(id);
    if (mark) mark.focus({ preventScroll: true });
    else boxRef.current.focus();
  }

  const { canZoom, canZoomIn, canZoomOut } = zoomOf(
    (hasEvents && drawing) || {},
  );

  function handleKeyDown(event) {
    const { key, target } = event;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const id = target.closest('[data-event]')?.dataset.event;
    const at = events.findIndex((one) => one.id === id);
    const last = events.length - 1;
    const to =
      id &&
      {
        ArrowLeft: at - 1,
        ArrowUp: at - 1,
        ArrowRight: at + 1,
        ArrowDown: at + 1,
        Home: 0,
        End: last,
      }[key];
    if (to !== undefined && to !== '') {
      event.preventDefault();
      focusOn(events[Math.max(0, Math.min(last, to))]);
      return;
    }
    const does = {
      '+': canZoomIn && zoomIn,
      '=': canZoomIn && zoomIn,
      '-': canZoomOut && zoomOut,
      0: canZoom && fit,
      Home: () => toEnd(false),
      End: () => toEnd(true),
    }[key];
    if (!does) return;
    event.preventDefault();
    does();
  }

  const missing = timeline.events
    .map((event, index) => ({ event, index }))
    .filter(({ event }) => !scene.events.some(({ id }) => id === event.id))
    .map(({ event, index }) => ({
      id: event.id,
      words: event.name.trim() || `Event ${index + 1}`,
    }));
  const missingWords = `Not on the timeline: ${missing.map(({ words }) => words).join(', ')}`;

  return (
    <section className={styles.section} aria-label="The timeline">
      <div className={styles.top}>
        <h2>
          <button
            type="button"
            className={styles.fold}
            data-fold
            aria-expanded={isOpen}
            aria-controls={bodyId}
            onClick={() => {
              setOpenId(null);
              flushSync(() => setIsOpen(!isOpen));
            }}
          >
            The timeline
            <Sign name="arrow" isOpen={isOpen} />
          </button>
        </h2>
        {isOpen && hasEvents && drawing?.today && !isTodayIn && (
          <span className={styles.today}>
            <Button
              variant="quiet"
              onClick={() => {
                boxRef.current.focus({ preventScroll: true });
                show(drawing.today, true);
              }}
            >
              Go to today
            </Button>
          </span>
        )}
        {isOpen && (
          <div className={styles.controls}>
            {canZoom && (
              <span className={styles.zoom}>
                <Button
                  variant="quiet"
                  aria-label="Zoom out"
                  aria-disabled={!canZoomOut}
                  onClick={() => canZoomOut && zoomOut()}
                >
                  <Sign name="less" />
                </Button>
                <Button
                  variant="quiet"
                  aria-label="Zoom in"
                  aria-disabled={!canZoomIn}
                  onClick={() => canZoomIn && zoomIn()}
                >
                  <Sign name="plus" />
                </Button>
                <Button
                  variant="quiet"
                  aria-label="Fit to screen"
                  onClick={fit}
                >
                  Fit
                </Button>
              </span>
            )}
            <Menu
              label={LAYOUTS.choices[layout]}
              name={`Layout: ${LAYOUTS.choices[layout]}`}
              choices={Object.entries(ABOUT).map(([name, hint]) => ({
                words: LAYOUTS.choices[name],
                hint: (isNarrow && ABOUT_NARROW[name]) || hint,
                isOn: name === layout,
                onPick() {
                  setOpenId(null);
                  change((own) => ({ ...own, layout: name }));
                },
              }))}
            />
            <Menu
              label="Look"
              choices={[
                ...Object.entries(THEMES.choices).map(([name, words]) => ({
                  words,
                  sample: <Sample name={name} />,
                  isOn: name === timeline.theme,
                  onPick: () => change((own) => ({ ...own, theme: name })),
                })),
                {
                  words: 'Show today',
                  apart: true,
                  isOn: timeline.today === 'yes',
                  onPick: () =>
                    change((own) => ({
                      ...own,
                      today: own.today === 'yes' ? 'no' : 'yes',
                    })),
                },
              ]}
            />
          </div>
        )}
      </div>
      <div id={bodyId} className={styles.stage} hidden={!isOpen}>
        <div
          className={`${theme.paper} ${styles.paper}`}
          data-theme={timeline.theme}
          data-paper
        >
          {/* It has to be reached to move in it by keyboard. */}
          <div
            ref={boxRef}
            className={styles.scroller}
            role="group"
            aria-label="The drawing"
            tabIndex={0}
            data-layout={layout}
            onScroll={onScroll}
            onKeyDown={handleKeyDown}
            onFocus={({ target }) => {
              const id = target.closest('[data-event]')?.dataset.event;
              if (id && id !== active?.id) setLastId(id);
              if (id) show(events.find((event) => event.id === id));
            }}
          >
            {hasEvents && drawing && (
              <Paper
                drawing={drawing}
                view={view}
                activeId={active.id}
                openId={opened?.id}
                isNarrow={isNarrow}
                isGoing={!hasBox(layout)}
                on={on}
              />
            )}
            {!hasEvents && <p className={styles.empty}>{EMPTY}</p>}
          </div>
          {hasEvents && <Legend lanes={scene.lanes} />}
          {opened && (
            <Details
              key={opened.id}
              event={opened}
              scene={scene}
              boxRef={boxRef}
              onGo={() => {
                setOpenId(null);
                goTo({ row: opened.id, part: 'name' });
              }}
              onClose={closeDetails}
            />
          )}
        </div>
        <div className={styles.notes}>
          {hasEvents &&
            drawing &&
            notesOf(drawing, { layout, isNarrow }).map((words) => (
              <span key={words}>{words}</span>
            ))}
          {missing.length > 0 && (
            <div className={styles.missing}>
              <Menu
                label={<span className={styles.cut}>{missingWords}</span>}
                name={missingWords}
                choices={missing.map(({ id, words }) => ({
                  id,
                  words,
                  onPick: () => goTo({ row: id, part: 'start' }),
                }))}
              />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
