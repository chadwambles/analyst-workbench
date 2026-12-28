import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Button from '../../components/Button.jsx';
import Notice from '../../components/Notice.jsx';
import {
  fontFor,
  loadFont,
  measureExactly,
  token,
  useFont,
} from '../../lib/drawing.js';
import { downloadFile } from '../../lib/export.js';
import { focusPage } from '../../lib/focusPage.js';
import { fileName, pictureName } from '../../lib/picture.js';
import { inQuotes } from '../../lib/words.js';
import { toZip } from '../../lib/zip.js';
import styles from './Downloads.module.css';
import { inFiles } from './inFiles.js';
import { sheet } from './logic.js';
import { drawPicture, pictureOf } from './picture.js';
import { drawSlide, slidesOf } from './slides.js';
import { useToday } from './useToday.js';

const { layout: LAYOUTS } = sheet.fields;
const UNTITLED = 'Timeline';
const paintWith = (theme) => ({
  theme,
  token: (name) => token(name).trim(),
  fontOf: (size, isBold) => fontFor(isBold, size),
});
const count = (number, one, many) =>
  `${number.toLocaleString('en-US')} ${number === 1 ? one : many}`;
const toPng = (canvas) =>
  new Promise((resolve) => {
    canvas.toBlob(resolve, 'image/png');
  });

const FAILED = 'The download could not be started.';
// The letters of a language can be in a file of their own.
const wordsOf = ({ title, events, lanes, eras }) =>
  [
    title,
    ...[...events, ...lanes, ...eras].flatMap(({ name, detail = '' }) => [
      name,
      detail,
    ]),
  ].join(' ');

// The scene, once its letters can be measured.
function useScene(timeline) {
  const font = useFont();
  const { scene, left } = useMemo(() => inFiles(timeline), [timeline]);
  const [isLoaded, setIsLoaded] = useState(false);
  useEffect(() => {
    loadFont(wordsOf(scene)).then(() => setIsLoaded(true));
  }, [scene]);
  return { scene, left, font, isLoaded };
}

// Whether this page is still there, for what goes on after waiting.
function useIsHere() {
  const isHere = useRef(true);
  useEffect(() => {
    isHere.current = true;
    return () => {
      isHere.current = false;
    };
  }, []);
  return isHere;
}

// A page that takes the place of the editor. Escape goes back, as "Cancel" does.
function Page({ heading, children, onClose }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const box = ref.current;
    box.focus({ preventScroll: true });
    window.scrollTo(0, 0);
    return () => {
      if (box.contains(document.activeElement)) focusPage();
    };
  }, []);
  return (
    <section
      ref={ref}
      tabIndex={-1}
      data-takes-focus
      className={styles.page}
      aria-label={heading}
      onKeyDown={({ key }) => key === 'Escape' && onClose()}
    >
      <h2>{heading}</h2>
      {children}
    </section>
  );
}

const Buttons = ({ children, onClose }) => (
  <div className={styles.buttons}>
    {children}
    <Button variant="quiet" onClick={onClose}>
      Cancel
    </Button>
  </div>
);

const listed = (parts) =>
  parts.length < 2
    ? parts.join('')
    : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;

// What isn't in a file, for each kind that there is one of. left: see inFiles.js.
const leftOut = ({ events, lanes, eras }) => [
  ...(events ? [`${count(events, 'event', 'events')} without a date`] : []),
  ...(lanes
    ? [`${count(lanes, 'lane', 'lanes')} without an event that has a date`]
    : []),
  ...(eras
    ? [`${count(eras, 'era', 'eras')} without dates that can be used`]
    : []),
];
const endsWords = ({ ends }) =>
  ends === 0
    ? ''
    : ` ${count(ends, 'event has', 'events have')} an end that can't be used, so only the start shows.`;

const tooLong = (canZoomOut) =>
  canZoomOut
    ? 'The whole timeline is too long for one sharp picture at this zoom. Zoom out, or download the web page.'
    : 'The whole timeline is too long for one sharp picture in this layout. Use Horizontal, or download the web page.';
const wholeWords = ({ isOther, canZoom }) => {
  if (isOther) return 'From the first event to the last, as on a computer.';
  return canZoom
    ? 'At the zoom you have now.'
    : 'From the first event to the last.';
};

export function DownloadPicture({ item: timeline, was, onClose, onDone }) {
  const { scene, left, font, isLoaded } = useScene(timeline);
  const today = useToday();
  const [kind, setKind] = useState(was ? 'view' : 'whole');
  const [problem, setProblem] = useState('');
  const isBusy = useRef(false);
  const isHere = useIsHere();
  const ref = useRef(null);
  const { layout, theme } = timeline;
  const plans = useMemo(() => {
    const plan = (kind) =>
      pictureOf({
        ...{ scene, layout, kind, today, measure: measureExactly },
        was: was ?? { width: 0 },
      });
    return { view: was && plan('view'), whole: plan('whole') };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Measures again with the font.
  }, [scene, layout, today, was, font, isLoaded]);
  const plan = plans[kind];
  useEffect(() => {
    if (!plan.isTooLong) drawPicture(ref.current, plan, paintWith(theme));
  }, [plan, theme]);

  async function handleDownload() {
    // A second press while it is made.
    if (isBusy.current) return;
    isBusy.current = true;
    setProblem('');
    drawPicture(ref.current, plan, paintWith(theme));
    const file = await toPng(ref.current);
    if (!isHere.current) return;
    isBusy.current = false;
    const isOk =
      file &&
      downloadFile(pictureName(timeline.title, UNTITLED), file, 'image/png')
        .status === 'ok';
    if (isOk) onDone();
    else setProblem('The picture could not be made.');
  }

  const sizeOf = ({ size }) =>
    `${size.map((one) => one.toLocaleString('en-US')).join(' by ')} pixels`;
  const choice = (name, words, about) => {
    const { isTooLong } = plans[name];
    return (
      <div className={styles.choice}>
        <label>
          <input
            type="radio"
            name="what"
            checked={kind === name}
            onChange={() => setKind(name)}
          />
          <span>{words}</span>
        </label>
        <p className={styles.hint}>
          {about}
          {!isTooLong && ` ${sizeOf(plans[name])}.`}
        </p>
        {isTooLong && kind === name && (
          <p className={styles.problem} role="status">
            {tooLong(plans[name].canZoomOut)}
          </p>
        )}
      </div>
    );
  };
  return (
    <Page heading="Download a picture" onClose={onClose}>
      {problem && <Notice message={problem} />}
      <fieldset className={styles.choices}>
        <legend>What is in it</legend>
        {plans.view &&
          choice(
            'view',
            'What is on screen',
            `${LAYOUTS.choices[layout]}, the part that you see now.${
              plans.view.outside > 0
                ? ` ${count(plans.view.outside, 'event is', 'events are')} outside it.`
                : ''
            }`,
          )}
        {choice('whole', 'The whole timeline', wholeWords(plans.whole))}
      </fieldset>
      {!plan.isTooLong && (
        <canvas
          ref={ref}
          className={styles.preview}
          role="img"
          aria-label={`The picture of ${inQuotes(timeline.title)}`}
        />
      )}
      <p className={styles.hint}>
        The title is on top.{' '}
        {listed(['Reasons', 'what was found', ...leftOut(left)])} are not in it.
        {endsWords(left)}
      </p>
      <Buttons onClose={onClose}>
        <Button
          aria-disabled={plan.isTooLong}
          onClick={() => !plan.isTooLong && handleDownload()}
        >
          Download picture
        </Button>
      </Buttons>
    </Page>
  );
}

export function DownloadPage({ item: timeline, onClose, onDone }) {
  const { scene, left } = useMemo(() => inFiles(timeline), [timeline]);
  const [problem, setProblem] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const isHere = useIsHere();
  const { events, lanes, eras } = scene;

  async function handleDownload() {
    if (isBusy) return;
    setIsBusy(true);
    setProblem('');
    try {
      const { webPage } = await import('./page/bundle.js');
      const page = await webPage(scene, {
        theme: timeline.theme,
        layout: timeline.layout,
        layouts: LAYOUTS.choices,
      });
      if (!isHere.current) return;
      const { status } = downloadFile(
        fileName(timeline.title, UNTITLED, 'html'),
        page,
        'text/html;charset=utf-8',
      );
      if (status === 'ok') return onDone();
      setProblem(FAILED);
    } catch {
      if (!isHere.current) return;
      setProblem(
        'The web page could not be made. Refresh this page to try again.',
      );
    }
    setIsBusy(false);
  }

  return (
    <Page heading="Download a web page" onClose={onClose}>
      {problem && <Notice message={problem} />}
      <p>
        One file that opens in any browser, without the internet, on a computer
        or a phone. Whoever opens it can zoom, change the layout and read the
        details.
      </p>
      <div>
        <h3>In the file</h3>
        <p>
          {listed([
            `The title ${inQuotes(scene.title)}`,
            `${count(events.length, 'event', 'events')} with ${events.length === 1 ? 'its' : 'their'} dates and details`,
            ...(lanes.length ? [count(lanes.length, 'lane', 'lanes')] : []),
            ...(eras.length ? [count(eras.length, 'era', 'eras')] : []),
            'the colors',
          ])}
          .
        </p>
      </div>
      <div>
        <h3>Not in the file</h3>
        <p>
          {listed([
            ...leftOut(left),
            '"Keep it because"',
            'what was found',
            'your other timelines',
            'your name',
          ]).replace(/^./, (first) => first.toUpperCase())}
          .{endsWords(left)}
        </p>
      </div>
      <p className={styles.hint}>
        Anyone you give the file to can read all of it. Read the details once
        more before you send it.
      </p>
      <Buttons onClose={onClose}>
        <Button onClick={handleDownload}>Download web page</Button>
      </Buttons>
    </Page>
  );
}

export function DownloadSlides({ item: timeline, onClose, onDone }) {
  const { scene, left, font, isLoaded } = useScene(timeline);
  const [without, setWithout] = useState(() => new Set());
  const [made, setMade] = useState(null); // How many, while they are made.
  const [message, setMessage] = useState('');
  const [problem, setProblem] = useState('');
  const stopped = useRef({ isOn: false }); // One for each time they are made.
  const stopRef = useRef(null);
  const makeRef = useRef(null);
  const numberOf = (id) =>
    timeline.events.findIndex((event) => event.id === id) + 1;
  const slides = useMemo(
    () => slidesOf(scene, { measure: measureExactly, without, numberOf }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Measures again with the font.
    [scene, without, font, isLoaded],
  );
  // The ones that don't fit with their detail, also after it is left off.
  const whole = useMemo(
    () => slidesOf(scene, { measure: measureExactly, numberOf }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- Measures again with the font.
    [scene, font, isLoaded],
  );
  const long = whole.filter(({ blocks }) => !blocks);
  const good = slides.filter(({ blocks }) => blocks);
  const missing = slides.length - good.length;
  const isMaking = made !== null;

  useEffect(() => {
    if (!isMaking) return undefined;
    stopRef.current?.focus();
    // On a phone, Back shows the list and this page is out of sight.
    const handleBack = () => {
      stopped.current.isOn = true;
      setMade(null);
    };
    window.addEventListener('popstate', handleBack);
    return () => window.removeEventListener('popstate', handleBack);
  }, [isMaking]);
  useEffect(
    () => () => {
      stopped.current.isOn = true;
    },
    [],
  );

  async function handleMake() {
    const mine = { isOn: false };
    stopped.current = mine;
    setMessage('');
    setProblem('');
    const canvas = document.createElement('canvas');
    const files = [];
    try {
      for (const [index, slide] of good.entries()) {
        setMade(index + 1);
        // The page gets its turn, so "Stop" works.
        await new Promise((resolve) => {
          setTimeout(resolve);
        });

        if (mine.isOn) return;
        drawSlide(canvas, slide, paintWith(timeline.theme));
        const file = await toPng(canvas);
        if (!file) throw new Error('No picture');
        const bytes = new Uint8Array(await file.arrayBuffer());
        files.push({ path: slide.file, bytes });
        if (mine.isOn) return;
      }
      const name = fileName(`${timeline.title} slides`, 'Slides', 'zip');
      const { status } = downloadFile(name, toZip(files), 'application/zip');
      if (status === 'ok') return onDone();
      setProblem(FAILED);
    } catch {
      setProblem(
        'The slides could not be made. Your browser may be out of memory.',
      );
    }
    setMade(null);
  }
  function handleStop() {
    stopped.current.isOn = true;
    setMade(null);
    setMessage('Stopped. Nothing was downloaded.');
    requestAnimationFrame(() =>
      makeRef.current?.querySelector('button').focus(),
    );
  }
  const leaveOff = (ids, isOff) =>
    setWithout((all) => {
      const next = new Set(all);
      for (const id of ids) {
        if (isOff) next.add(id);
        else next.delete(id);
      }
      return next;
    });

  const canLeaveMore = long.some(
    ({ id, hasDetail }) => hasDetail && !without.has(id),
  );

  const heard =
    isMaking && (made === 1 || made % 10 === 0)
      ? `Making slide ${made} of ${good.length}`
      : message;
  return (
    <Page heading="Download slides" onClose={isMaking ? handleStop : onClose}>
      {problem && <Notice message={problem} />}
      <p>
        A zip with {count(good.length, 'picture', 'pictures')} of 1080 by 1350
        pixels: a cover, and one for each event with a date, in order of time.
      </p>
      <p className={styles.hint}>
        Dates, titles, details and the names of lanes are on them.{' '}
        {listed(['Reasons', 'what was found', ...leftOut(left)])} are not.
        {endsWords(left)}
      </p>
      {long.length > 0 && (
        <div className={styles.long}>
          <h3>
            {missing > 0
              ? `${count(missing, "slide won't", "slides won't")} be made`
              : 'Every slide will be made'}
          </h3>
          <ul>
            {long.map((slide) => {
              const isOff = without.has(slide.id);
              const isBad = !slides.find(({ id }) => id === slide.id).blocks;
              const what = slide.hasDetail ? 'detail' : 'text';
              return (
                <li key={slide.id ?? 'cover'} data-own>
                  {!isBad ? (
                    <p className={styles.hint}>
                      The detail of {inQuotes(slide.title)} is left off.
                    </p>
                  ) : (
                    <p className={styles.problem}>
                      The {what} of {inQuotes(slide.title)} is too long for a
                      slide.{' '}
                      {slide.hasDetail && !isOff
                        ? 'Shorten it, or leave the detail off this slide.'
                        : 'Shorten it.'}
                    </p>
                  )}
                  {slide.hasDetail && (
                    <label>
                      <input
                        type="checkbox"
                        checked={isOff}
                        aria-label={`Leave the detail off the slide of ${inQuotes(slide.title)}`}
                        onChange={({ target }) =>
                          leaveOff([slide.id], target.checked)
                        }
                      />
                      <span>Leave the detail off this slide</span>
                    </label>
                  )}
                </li>
              );
            })}
          </ul>
          {long.length > 1 && canLeaveMore && (
            <Button
              variant="quiet"
              onClick={() => {
                leaveOff(
                  long.map(({ id }) => id),
                  true,
                );
                // The pressed button is about to go.
                makeRef.current.querySelector('button').focus();
              }}
            >
              Leave the detail off all of them
            </Button>
          )}
        </div>
      )}
      <p className={styles.hidden} role="status">
        {heard}
      </p>
      {isMaking ? (
        <div className={styles.buttons}>
          <span>
            Making slide {made} of {good.length}
          </span>
          <Button ref={stopRef} variant="quiet" onClick={handleStop}>
            Stop
          </Button>
        </div>
      ) : (
        <div ref={makeRef} className={styles.buttons}>
          <Button
            aria-disabled={good.length === 0}
            onClick={() => good.length > 0 && handleMake()}
          >
            Download {count(good.length, 'slide', 'slides')}
          </Button>
          <Button variant="quiet" onClick={onClose}>
            Cancel
          </Button>
          {message && <span aria-hidden="true">{message}</span>}
        </div>
      )}
    </Page>
  );
}
