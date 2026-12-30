import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { showWhole } from '../../lib/useWholeFocus.js';
import File from './File.jsx';
import Finding from './Finding.jsx';
import Findings from './Findings.jsx';
import { firstIn, inOrder, nextIn, shownOf } from './groups.js';
import Kept from './Kept.jsx';
import { answerAll, keepValues, othersLike } from './logic.js';
import { keepFound, useFound } from './opened.js';
import { titled } from './title.js';
import { withFile, withNewer } from './versions.js';
import styles from './WorkbookChecker.module.css';

// The same as in the CSS.
const WIDE = 900;
const TALL = 600;
const NO_FILTER = { kind: '', sheet: '' };
// The second half of a double click, after the next finding has opened there.
const SECOND_CLICK = 500;
const TOP = 64;
const EDGE = 16;

// R7 to R14. The file and what is kept are above what was found.
export default function WorkbookChecker(props) {
  const { item, change, changeAll, copy, went, start } = props;
  const pageRef = useRef(null);
  const [said, setSaid] = useState('');
  const [filter, setFilter] = useState(NO_FILTER);
  const [isWide, setIsWide] = useState(true);
  const found = useFound(item);
  const all = shownOf(item);
  const shown = inOrder(all, filter);
  const [chosenId, setChosenId] = useState(() => firstIn(shown)?.id ?? null);
  // The ones that get the reason that is typed now.
  const [together, setTogether] = useState([]);
  const answeredAt = useRef(0);
  // The last press on the bar at the bottom that was done.
  const handledRef = useRef(went?.at);
  // Undo, a filter or a newer version can take the open one away.
  const open =
    chosenId === null
      ? undefined
      : (shown.find(({ id }) => id === chosenId) ?? firstIn(shown));

  useLayoutEffect(() => {
    const measure = () =>
      setIsWide(
        pageRef.current.clientWidth >= WIDE && window.innerHeight >= TALL,
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(pageRef.current);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  const find = (what) => pageRef.current.querySelector(what);
  const lineOf = (id) => find(`[data-line="${CSS.escape(id)}"]`);
  const topOf = (id) => lineOf(id).getBoundingClientRect().top;

  // Opens another finding, and keeps what is under the pointer in its place. was: where
  // the open line was. by: what changes with it.
  function openOne(id, was, by) {
    flushSync(() => {
      by?.();
      setTogether([]);
      setChosenId(id);
    });
    const line = id && lineOf(id);
    if (!line) return;
    if (!isWide) {
      if (was !== undefined) window.scrollBy(0, topOf(id) - was);
      const press = by && find('[data-press-row]');
      if (press) showWhole(press);
      return;
    }
    bringLine(line);
  }
  // The list moves under the open finding, which stays where it is in the window.
  function bringLine(line) {
    const { top, bottom } = line.getBoundingClientRect();
    const bar = document.querySelector('[data-next]')?.offsetHeight ?? 0;
    if (top < EDGE || bottom > window.innerHeight - bar - EDGE)
      window.scrollBy(0, top - TOP);
  }
  const focusAnswer = (answer) =>
    find(`[data-finding] [data-answer=${answer}]`)?.focus({
      preventScroll: true,
    });
  const patch = (own, ids, parts) => ({
    ...own,
    findings: own.findings.map((one) =>
      ids.includes(one.id) ? { ...one, ...parts } : one,
    ),
  });

  // like: whether the others like it get the same answer.
  function answer(one, value, like = []) {
    answeredAt.current = performance.now();
    const ids = [one.id, ...like.map(({ id }) => id)];
    const make = (own) => {
      const next = patch(own, [one.id], {
        answer: value,
        why: value === 'fine' ? one.why : '',
      });
      return like.length > 0
        ? answerAll(
            next,
            next.findings.find(({ id }) => id === one.id),
          )
        : next;
    };
    const apply = () => {
      if (like.length > 0) changeAll(make, `${ids.length} answers given.`);
      else if (one.why.trim() && value !== 'fine')
        changeAll(make, 'The reason is gone.');
      else change(make);
    };
    if (value === 'fine') {
      flushSync(() => {
        apply();
        setTogether(ids);
      });
      find('[data-finding] textarea').focus({ preventScroll: isWide });
      return;
    }
    const next =
      one.answer === '' && nextIn(shown, one.id, ({ id }) => ids.includes(id));
    if (value === '' || !next) {
      const isLast =
        value !== '' && !nextIn(shown, one.id, ({ id }) => ids.includes(id));
      flushSync(() => {
        apply();
        setTogether([]);
        setSaid(
          value === ''
            ? 'Not answered.'
            : isLast
              ? 'All of these have an answer.'
              : '',
        );
      });
      // One Enter too many would take the last answer back.
      if (isLast && one.answer === '')
        find('[data-finding]').focus({ preventScroll: true });
      else focusAnswer(value || one.answer);
      return;
    }
    openOne(next.id, topOf(one.id), apply);
    focusAnswer('fix');
  }
  function goNext(one) {
    const next = nextIn(shown, one.id);
    if (!next) return;
    answeredAt.current = performance.now();
    openOne(next.id, topOf(one.id), () => {});
    focusAnswer('fine');
  }
  function isFixed(one) {
    const next = nextIn(shown, one.id) ?? shown.find(({ id }) => id !== one.id);
    const was = topOf(one.id);
    openOne(next?.id ?? null, was, () => {
      change((own) => patch(own, [one.id], { gone: 'gone' }));
      setSaid('It counts as fixed.');
    });
    if (next) focusAnswer('fine');
    else find('[data-place=found]').focus();
  }

  // ---- The file ----

  const wordsFor = (next) => {
    const { length } = shownOf(next);
    return length === 0 ? 'Read. Nothing was found.' : `${length} found.`;
  };
  function take(what, isHere) {
    const isNewer = item.file.trim() !== '' || item.findings.length > 0;
    const next = titled(
      isNewer ? withNewer(item, what) : withFile(item, what),
      what.file,
    );
    // Something may have been answered while the file was read, and the item is that one.
    flushSync(() => {
      keepFound(item.id, what.found);
      const make = () => next;
      if (isNewer) changeAll(make, 'The newer version is open.');
      else change(make);
      setFilter(NO_FILTER);
      setTogether([]);
      setChosenId(firstIn(inOrder(shownOf(next), NO_FILTER))?.id ?? null);
      setSaid(wordsFor(next));
    });
    if (!isHere) return;
    const first = find('[data-finding]') ?? find('[data-place=found]');
    first.focus({ preventScroll: true });
    showWhole(find('[aria-current], [data-line]') ?? first);
  }
  const takeNew = (what) =>
    start((empty) => {
      keepFound(empty.id, what.found);
      return titled(withFile(empty, what), what.file);
    });

  // From the bar at the bottom. It takes a filter off that hides the finding.
  const [handled, setHandled] = useState(went?.at);
  if (went?.show && went.at !== handled) {
    setHandled(went.at);
    setFilter(NO_FILTER);
    setTogether([]);
    setChosenId(went.show);
  }
  useEffect(() => {
    if (!went?.show || went.at === handledRef.current) return;
    handledRef.current = went.at;
    const field = went.part === 'why' && find('[data-finding] textarea');
    const target = field || find('[data-finding]');
    target?.focus({ preventScroll: isWide });
    const line = lineOf(went.show);
    if (!line) return;
    if (isWide) return bringLine(line);
    showWhole(line);
    showWhole(field || find('[data-press-row]'));
  });

  const hiddenSheetOf = ({ sheet: name }) => {
    const own = item.findings.find(
      (one) =>
        one.kind === 'sheet' && one.sheet === name && one.gone !== 'gone',
    );
    if (!own) return false;
    return /very/i.test(own.detail) ? 'veryHidden' : true;
  };
  const isSecond = (event) => {
    if (
      event.detail > 1 &&
      performance.now() - answeredAt.current < SECOND_CLICK &&
      event.target.closest('[data-finding], [data-line]')
    ) {
      event.preventDefault();
      event.stopPropagation();
    }
  };
  // A key that is held down doesn't answer the next ones too.
  const isHeld = (event) => {
    if (
      event.repeat &&
      ['Enter', ' '].includes(event.key) &&
      event.target.closest('[data-press-row]')
    )
      event.preventDefault();
  };

  const kept = (
    <Kept
      key={`${isWide}`}
      item={item}
      isOpen={Boolean(found)}
      startsOpen={isWide || item.findings.length === 0}
      keep={(isOn) => change((own) => keepValues(own, isOn, found))}
    />
  );
  return (
    <div
      ref={pageRef}
      className={styles.frame}
      onMouseDownCapture={isSecond}
      onClickCapture={isSecond}
      onKeyDownCapture={isHeld}
    >
      <div className={styles.page}>
        <div className={styles.sides}>
          <File item={item} take={take} takeNew={takeNew} say={setSaid} />
          <div className={styles.part}>{kept}</div>
        </div>
        <Findings
          item={item}
          all={all}
          filter={filter}
          setFilter={(next) => {
            setFilter(next);
            setTogether([]);
            setChosenId(firstIn(inOrder(all, next))?.id ?? '');
          }}
          openId={open?.id}
          isWide={isWide}
          openLine={(id) => {
            const isSame = open?.id === id;
            if (isSame && isWide) return;
            answeredAt.current = performance.now();
            openOne(isSame ? null : id, topOf(id));
          }}
          copyList={(text) => copy(text, 'list')}
          showAll={() => {
            flushSync(() => {
              setFilter(NO_FILTER);
              setChosenId(firstIn(inOrder(all, NO_FILTER))?.id ?? null);
            });
            find('[data-filters] select').focus();
          }}
        >
          {open && (
            <Finding
              key={open.id}
              item={item}
              finding={open}
              together={together.includes(open.id) ? together : [open.id]}
              hiddenSheet={hiddenSheetOf(open)}
              hasOpen={Boolean(nextIn(shown, open.id))}
              copy={copy}
              answer={(value) =>
                answer(open, open.answer === value ? '' : value)
              }
              answerLike={(value) =>
                answer(open, value, othersLike(item, open))
              }
              change={(why) =>
                change((own) =>
                  patch(
                    own,
                    together.includes(open.id) ? together : [open.id],
                    { why },
                  ),
                )
              }
              goNext={() => goNext(open)}
              isFixed={() => isFixed(open)}
            />
          )}
        </Findings>
      </div>
      <p aria-live="polite" className={styles.unseen}>
        {said}
      </p>
    </div>
  );
}
