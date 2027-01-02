import { use, useLayoutEffect, useMemo } from 'react';
import { flushSync } from 'react-dom';
import SheetTool from '../../components/SheetTool.jsx';
import Back from './Back.jsx';
import Checker, { TOO_LONG } from './Checker.jsx';
import Keep from './Keep.jsx';
import { findForms } from '../../lib/private/forms.js';
import { TITLE_LIMIT } from '../../lib/sheet/work.js';
import { hidesWords, MOST_CHARACTERS, NOT_KEPT, sheet } from './logic.js';
import { PageContext, sessionFor, usePage } from './page.js';
import { newSession, withText } from './session.js';
import skill from './SKILL.md?raw';
import { counts, nextStep } from './steps.js';
import ToCopy from './ToCopy.jsx';
import styles from './SafeToPaste.module.css';

const TitleNote = () => (
  <p className={`${styles.small} ${styles.note}`}>
    The title is saved, also when the words are not. Use one that gives nothing
    away.
  </p>
);

// Each sample list has an invented text of its own, until somebody changes the text or
// clears it.
function SampleText({ item }) {
  const { page, texts } = use(PageContext);
  const { id } = item;
  const own = texts?.[id];
  useLayoutEffect(() => {
    if (!own) return;
    const { session, answer, sample } = page.get();
    const isOwn = sample !== null && session.text === texts[sample];
    if (sample === id || answer !== '') return;
    if (!isOwn && session.text !== '') return;
    page.set((old) => ({
      ...old,
      isTouched: false,
      sample: id,
      session: withText(newSession(), own),
    }));
  }, [own, id, page, texts]);
  return null;
}

const VIEW = {
  name: 'Safe to paste',
  isPrivate: true,
  titleLabel: 'Name of the word list',
  csvName: 'word-lists.csv',
  pasteHint:
    'Import is for word lists you saved from this tool, and it keeps their words on this device. To look at a text, open a list and paste it there. Paste text from "Copy as Markdown", or from an AI agent that used the instructions.',
  empty: {
    heading: 'Safe to paste?',
    text: 'Paste a text before you give it to an AI. The tool finds email addresses, numbers, keys and what looks like a name, and puts a made-up word in their place. Later it puts the real ones back. The text is never saved. These are written rules, not AI. This tool sends nothing anywhere.',
  },
  skill: {
    text: skill,
    task: 'take private things out of a text before it goes to another AI or person',
    item: 'a text without names, addresses and keys',
    before:
      'The AI that follows these instructions reads the whole private text. Use them only with an AI that may see it, such as one your work allows. For any other AI, use the tool on this page.',
    useOnce: 'Use it once, in an AI that may see the private text.',
  },
  copiedNote: (item) => (hidesWords(item) ? NOT_KEPT : ''),
  downloadNote: (all) =>
    all.some(hidesWords)
      ? 'Downloaded. Words that are not kept are not in this file.'
      : '',
  parts: {},
  layout: [
    { Show: SampleText },
    { Show: TitleNote },
    { Show: Checker },
    { Show: ToCopy },
    { Show: Back },
    {
      table: 'words',
      heading: 'Words of your own',
      hints: ['They are found everywhere in your text, in any letter case.'],
      columns: {
        word: { label: 'Word', isStrong: true, exact: true },
        kind: { label: 'Kind', size: 'choice', isQuiet: true },
      },
      pasteHint: 'One word on each line, such as the names of your projects.',
    },
    { Show: Keep },
  ],
};

const IS_FULL =
  'Your text already has something in it, so what you pasted in the title was not added. Clear it first, or paste over it here.';

// The title is saved, and a text never is. A text that is pasted or dropped in the title,
// which has the focus in a new list, goes to its own box.
function moveText(event, page) {
  if (!event.target.matches('[data-title]')) return;
  const from = event.clipboardData ?? event.dataTransfer;
  const typed = from.getData('text/plain');
  const isTitle =
    typed.length <= TITLE_LIMIT &&
    !/[\r\n]/.test(typed.trim()) &&
    findForms(typed).length === 0;
  if (isTitle) return;
  event.preventDefault();
  const isFree = page.get().session.text === '' && !page.get().draft;
  const fits = typed.length <= MOST_CHARACTERS;
  const text = typed.replace(/\r\n?/g, '\n');
  flushSync(() =>
    page.set((old) =>
      isFree && fits
        ? {
            ...old,
            isTouched: true,
            notice: '',
            session: withText(old.session, text),
          }
        : { ...old, notice: fits ? IS_FULL : TOO_LONG },
    ),
  );
  document.querySelector('[data-box="text"] textarea')?.focus();
}

// The browser can send a page away to translate it or to check its spelling.
const PRIVATE = { translate: 'no', spellCheck: false };

// texts: a text for each sample list, by its id.
export default function SafeToPaste({ texts, saveAs, samples }) {
  const { page, state } = usePage(saveAs ?? 'safe-to-paste');
  const context = useMemo(() => ({ page, state, texts }), [page, state, texts]);
  const view = useMemo(
    () => ({
      ...VIEW,
      nextStep: (item) => nextStep(item, sessionFor(state, item), state.answer),
      counts: (item) => counts(item, sessionFor(state, item)),
    }),
    [state],
  );
  return (
    <PageContext value={context}>
      <div
        className={styles.all}
        data-safe
        onPasteCapture={(event) => moveText(event, page)}
        onDropCapture={(event) => moveText(event, page)}
        {...PRIVATE}
        writingsuggestions="false"
      >
        <SheetTool
          toolId="safe-to-paste"
          sheet={sheet}
          view={view}
          saveAs={saveAs}
          samples={samples}
        />
      </div>
    </PageContext>
  );
}
