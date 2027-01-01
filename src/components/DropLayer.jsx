import { useEffect, useRef, useState } from 'react';
import {
  ALL_BACKUP,
  backupIn,
  countFiles,
  FOLDER,
  hasFiles,
  kindOf,
  MANY,
  MOST_OTHER,
  NO_CSV,
  OTHER_BACKUP,
  TOO_LARGE,
  toolBackup,
} from '../lib/dropped.js';
import { newId } from '../lib/ids.js';
import { decodeFile, limitFor } from '../lib/readFile.js';
import styles from './DropLayer.module.css';
import { allPlaces } from './dropPlaces.js';

// Around the box of a part of the page.
const EDGE = 8;
// The browser doesn't always say that the file has left.
const GONE_AFTER = 1500;

// Where text can be dropped.
const isField = (target) =>
  target instanceof Element &&
  target.closest(
    'input:not([type="checkbox"], [type="radio"], [type="file"]), textarea, [contenteditable="true"]',
  );

// The parts of the page that take a file, as they lie now. One that is hidden, as on a
// phone while the list shows, has no size.
const partsNow = () =>
  allPlaces().flatMap((place) => {
    const box = place.box?.current?.getBoundingClientRect();
    if (!box?.width) return [];
    return [
      {
        place,
        left: Math.round(box.left - EDGE),
        top: Math.round(box.top - EDGE),
        width: Math.round(box.width + 2 * EDGE),
        height: Math.round(box.height + 2 * EDGE),
      },
    ];
  });

const wholePage = () => allPlaces().find(({ box }) => !box);

// The part of the page under the file, or else the page itself.
const placeAt = ({ clientX, clientY }, parts) =>
  parts.find(
    ({ left, top, width, height }) =>
      clientX >= left &&
      clientX <= left + width &&
      clientY >= top &&
      clientY <= top + height,
  )?.place ?? wholePage();

const isSame = (one, other) =>
  one?.over === other.over &&
  one.isMany === other.isMany &&
  one.parts.length === other.parts.length &&
  one.parts.every((part, index) =>
    Object.entries(part).every(
      ([key, value]) => other.parts[index][key] === value,
    ),
  );

// Lies over the page while a file is dragged over it, and gives a dropped file to the
// place under it. Where nothing takes a file, it only keeps the browser from leaving
// the page to show the file. say(message, isProblem, link): the shell's.
export default function DropLayer({ say, closeNote }) {
  // While a file is over the page: { isMany, over, parts }.
  const [drag, setDrag] = useState(null);
  const latest = useRef(null);
  useEffect(() => {
    latest.current = { say, closeNote };
  });

  useEffect(() => {
    let timer;
    let isShown = false;
    // The last file that was dropped, so that a slow one doesn't come after it.
    let last;
    const path = () => window.location.pathname;
    const end = () => {
      clearTimeout(timer);
      isShown = false;
      setDrag(null);
    };

    function handleOver(event) {
      const { dataTransfer } = event;
      if (!hasFiles(dataTransfer)) {
        // A picture or a link would open too. Text can still go in a field.
        if (!isField(event.target)) {
          event.preventDefault();
          dataTransfer.dropEffect = 'none';
        }
        return;
      }
      event.preventDefault();
      const parts = partsNow();
      const over = placeAt(event, parts);
      const isMany = countFiles(dataTransfer) > 1;
      // Also with too many. With "none" the browser wouldn't say that they were dropped.
      dataTransfer.dropEffect = over ? 'copy' : 'none';
      clearTimeout(timer);
      if (!over) return;
      timer = setTimeout(end, GONE_AFTER);
      isShown = true;
      // Every time, because the page can scroll under the file.
      const next = { over, isMany, parts };
      setDrag((now) => (isSame(now, next) ? now : next));
    }

    // From one part of the page to another isn't leaving it.
    function handleLeave({ relatedTarget }) {
      if (relatedTarget) return;
      clearTimeout(timer);
      timer = setTimeout(end, 100);
    }

    async function handleDrop(event) {
      const { dataTransfer } = event;
      if (!hasFiles(dataTransfer)) {
        if (!isField(event.target)) event.preventDefault();
        return;
      }
      event.preventDefault();
      end();
      const over = placeAt(event, partsNow());
      if (!over) return;
      const refuse = (message, link) => {
        last = null;
        latest.current.say(message, true, link);
      };
      const { files } = dataTransfer;
      if (files.length > 1) {
        refuse(MANY);
        return;
      }
      // Only known until this function waits for something.
      const [first] = dataTransfer.items ?? [];
      if (first?.webkitGetAsEntry?.()?.isDirectory) {
        refuse(FOLDER);
        return;
      }
      const [file] = files;
      if (!file) return;
      const mine = { path: path() };
      if (over.read) {
        last = mine;
        const read = await over.read(file, over.limit);
        if (last !== mine || path() !== mine.path) return;
        latest.current.closeNote();
        over.take({ ...read, id: newId() });
        return;
      }
      const kind = kindOf(file);
      if (kind === 'other') {
        refuse(wholePage()?.refuse?.(file) ?? NO_CSV);
        return;
      }
      last = mine;
      const read = await decodeFile(
        file,
        kind === 'sheet' ? limitFor(over.limit, file.name) : MOST_OTHER,
      );
      // Another file was dropped, or another page opened, while this one was read.
      if (last !== mine || path() !== mine.path) return;
      if (kind === 'sheet') {
        latest.current.closeNote();
        over.take({ ...read, id: newId() });
        return;
      }
      if (read.status === 'large') {
        refuse(TOO_LARGE);
        return;
      }
      const tool = wholePage();
      const backup = backupIn(read.text, tool?.isOwn);
      if (!backup && over.takes?.(read.text)) {
        // As when it is chosen with the button.
        const isLarge = file.size > limitFor(over.limit, file.name);
        latest.current.closeNote();
        over.take({
          ...read,
          ...(isLarge && { status: 'large' }),
          id: newId(),
        });
      } else if (backup === 'all') {
        refuse(ALL_BACKUP, { to: '/your-work', words: 'Go to your work' });
      } else if (backup === 'tool') {
        refuse(tool ? toolBackup(tool.items, tool.hasItems) : NO_CSV);
      } else if (backup === 'other') {
        refuse(OTHER_BACKUP);
      } else refuse(NO_CSV);
    }

    // It closes the layer, and not also what someone is typing in under it.
    function handleKeyDown(event) {
      if (event.key !== 'Escape' || !isShown) return;
      event.stopPropagation();
      end();
    }

    // Before anything on the page sees them.
    const all = [
      ['dragenter', handleOver],
      ['dragover', handleOver],
      ['dragleave', handleLeave],
      ['drop', handleDrop],
      ['keydown', handleKeyDown],
    ];
    for (const [name, call] of all) window.addEventListener(name, call, true);
    return () => {
      clearTimeout(timer);
      for (const [name, call] of all) {
        window.removeEventListener(name, call, true);
      }
    };
  }, []);

  if (!drag) return null;
  const { isMany, over, parts } = drag;
  const page = wholePage();
  const isOnPage = !isMany && over === page;
  return (
    <div className={styles.layer} aria-hidden="true" data-drop-layer>
      <div className={isOnPage ? styles.edgeOver : styles.edge} />
      <p className={isOnPage ? styles.wordsOver : styles.words}>
        {isMany ? 'Drop one file at a time' : page?.words}
      </p>
      {!isMany &&
        parts.map(({ place, ...box }) => (
          <p
            key={place.words}
            className={place === over ? styles.partOver : styles.part}
            style={box}
          >
            {place.words}
          </p>
        ))}
    </div>
  );
}
