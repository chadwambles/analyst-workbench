import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Button from '../components/Button.jsx';
import EmptyState from '../components/EmptyState.jsx';
import FileButton from '../components/FileButton.jsx';
import Notice from '../components/Notice.jsx';
import RestorePanel from '../components/RestorePanel.jsx';
import TellMissing from '../components/TellMissing.jsx';
import Toast from '../components/Toast.jsx';
import WorkList from '../components/WorkList.jsx';
import Workspace from '../components/Workspace.jsx';
import {
  addPlanned,
  backupFileName,
  countAdds,
  makeBackup,
  MOST_BYTES,
  planRestore,
  readBackupFile,
  workIn,
  writeAll,
} from '../lib/back/backup.js';
import { HOME, readHome, whenOpened, withoutPin } from '../lib/back/home.js';
import {
  count,
  damagedWords,
  inSentence,
  previewWords,
  things,
} from '../lib/back/words.js';
import { downloadFile } from '../lib/export.js';
import { newId } from '../lib/ids.js';
import { keyFor, load, putBack, readText, save } from '../lib/storage.js';
import { changeHome } from '../lib/useHome.js';
import { openTools } from '../tools/open.js';
import { inGroups, toolPath } from '../tools/registry.js';
import { loadSaved } from '../tools/saved.js';
import styles from './ListPage.module.css';

// In the order of the sidebar.
const TOOLS = inGroups(openTools, ({ id }) => id).flatMap(({ items }) => items);
const NAMES = Object.fromEntries(TOOLS.map(({ id, name }) => [id, name]));

// Asked for once. The page waits for it as for its own code.
let described;
const describe = () =>
  (described ??= Promise.all(
    TOOLS.map(async ({ id, name }) => ({
      id,
      name,
      saved: await loadSaved(id),
    })),
  ));

const readTools = (tools) =>
  tools.map((tool) => ({ ...tool, stored: load(tool.id) }));
const readPins = () => readHome(load(HOME)).pins;

const NOTHING = 'Nothing has changed.';
const WRONG_FILE = {
  other: `This isn't a backup of Analyst Workbench. ${NOTHING}`,
  newer: `This backup is from a newer version of the site. Refresh the page and try again. ${NOTHING}`,
  large: `That file is over the limit of 60 MB. ${NOTHING}`,
  failed: `That file could not be read. ${NOTHING}`,
};
const NOT_ADDED = {
  full: 'This browser has no room for all of it.',
  blocked: 'This browser is blocking storage.',
};

// The one tool that this work can be of, or nothing.
function toolOf(tools, data) {
  const fits = tools.filter(
    ({ saved }) => workIn(saved, { status: 'ok', data }).status === 'ok',
  );
  return fits.length === 1 ? fits[0] : null;
}

const dayInWords = (at) => {
  const date = new Date(at);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
};

export default function YourWorkPage() {
  const all = use(describe());
  const [tools, setTools] = useState(() => readTools(all));
  // The backup that is being looked at.
  const [backup, setBackup] = useState(null);
  // { id, message, tool }. tool: the one to open.
  const [problem, setProblem] = useState(null);
  // The last restore, while it can be undone: { id, message, writes, pins, hadHome }.
  // pins: those that were added. hadHome: the home page had saved something before.
  const [restored, setRestored] = useState(null);
  const toastRef = useRef(null);

  useEffect(() => {
    // A tool saves its last change when the visitor leaves it, which is after the
    // first look. Another tab can save at any time.
    const look = () => setTools(readTools(all));
    look();
    const listen = ({ key }) => {
      look();
      // What was opened last is no reason to take Undo away.
      if (key !== keyFor(HOME)) setRestored(null);
    };
    window.addEventListener('storage', listen);
    return () => window.removeEventListener('storage', listen);
  }, [all]);

  const closeToast = useCallback(
    (id) => setRestored((toast) => (toast?.id === id ? null : toast)),
    [],
  );
  const say = (message, tool) => setProblem({ id: newId(), message, tool });

  const works = useMemo(
    () =>
      tools.map((tool) => ({ ...tool, ...workIn(tool.saved, tool.stored) })),
    [tools],
  );
  const isBlocked = works.some(({ status }) => status === 'blocked');
  const damaged = works.filter(({ status }) => status === 'damaged');
  const now = new Date();
  const lists = works
    .filter(({ status }) => status === 'ok')
    .map(({ id, name, saved, data }) => ({
      id,
      name,
      items: data[saved.key]
        .toSorted((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
        .map((item) => ({
          toolId: id,
          id: item.id,
          title: item.title,
          when: whenOpened(item.updatedAt, now),
        })),
    }));
  const total = lists.reduce((sum, { items }) => sum + items.length, 0);

  function handleDownload() {
    const at = new Date();
    const { backup: made } = makeBackup(
      readTools(all),
      readPins(),
      at.toISOString(),
    );
    const { status } = downloadFile(
      backupFileName(at),
      JSON.stringify(made),
      'application/json',
    );
    if (status === 'ok') setProblem(null);
    else say('The download could not be started.');
  }

  function handleFile({ status, text }) {
    if (status !== 'ok') {
      setBackup(null);
      return say(WRONG_FILE[status]);
    }
    const file = readBackupFile(text);
    if (!file.problem) {
      setProblem(null);
      setRestored(null);
      return setBackup({ id: newId(), ...file.backup });
    }
    setBackup(null);
    if (file.problem !== 'tool') return say(WRONG_FILE[file.problem]);
    const tool = toolOf(all, file.data);
    return say(
      `This is a backup of one tool${tool ? `, the ${inSentence(tool.name)}` : ''}. Open that tool and choose "Restore backup". ${NOTHING}`,
      tool,
    );
  }

  function handleAdd() {
    // Once more, because another tab can have saved since the preview.
    const home = readHome(load(HOME));
    const plan = planRestore(backup, readTools(all), home.pins);
    const at = new Date().toISOString();
    const writes = plan.plans
      .filter(({ add }) => add.length > 0)
      .map((one) => ({
        id: one.id,
        before: readText(one.id),
        after: addPlanned(
          all.find(({ id }) => id === one.id).saved,
          one,
          newId,
          at,
        ),
      }));
    if (plan.pins.length > 0) {
      writes.push({
        id: HOME,
        before: readText(HOME),
        after: { ...home, pins: [...home.pins, ...plan.pins] },
      });
    }
    // Nothing depends on what the home page saved, so it may be damaged.
    const write = (id, data) => save(id, data, { replaceDamaged: id === HOME });
    const { status, isBack } = writeAll(writes, write, putBack);
    setTools(readTools(all));
    if (status !== 'ok') {
      const reason = NOT_ADDED[status] ?? 'This could not be saved.';
      return say(
        `${reason} ${isBack ? 'Nothing was added.' : 'Look through the list, because some of it may have been added.'}`,
      );
    }
    const adds = countAdds(plan);
    setBackup(null);
    setProblem(null);
    setRestored({
      id: newId(),
      message: `Added ${adds > 0 ? things(adds) : count(plan.pins.length, 'pin')}.`,
      writes: writes
        .filter(({ id }) => id !== HOME)
        .map(({ id, before }) => ({ id, before, written: readText(id) })),
      pins: plan.pins,
      hadHome: writes.at(-1)?.id !== HOME || writes.at(-1).before !== null,
    });
    return undefined;
  }

  function handleUndo() {
    const { writes, pins, hadHome } = restored;
    setRestored(null);
    if (writes.some(({ id, written }) => readText(id) !== written)) {
      say('Something was changed since, so this can no longer be undone.');
    } else if (
      writes.map(({ id, before }) => putBack(id, before)).includes(false)
    ) {
      say('This could not be undone. Look through the list.');
    } else if (pins.length > 0) {
      // Only the pins, because something can have been opened since.
      changeHome((home) => pins.reduce(withoutPin, home));
      const { pins: left, opened } = readHome(load(HOME));
      if (!hadHome && left.length + opened.length === 0) putBack(HOME, null);
    }
    setTools(readTools(all));
  }

  const fileButton = (variant) => (
    <FileButton
      variant={variant}
      accept=".json,application/json"
      limit={MOST_BYTES}
      onRead={handleFile}
    >
      Restore from a backup
    </FileButton>
  );

  const openButton = (tool) => (
    <Button key={tool.id} variant="quiet" to={toolPath(tool)}>
      Open the {inSentence(tool.name)}
    </Button>
  );
  const notice = !backup && (problem || isBlocked || damaged.length > 0) && (
    <>
      {isBlocked && (
        <Notice message="This browser is blocking storage, so nothing can be saved or restored here." />
      )}
      {damaged.length > 0 && (
        <Notice message={damagedWords(damaged.map(({ name }) => name))}>
          {damaged.map(openButton)}
        </Notice>
      )}
      {problem && (
        <Notice key={problem.id} takeFocus message={problem.message}>
          {problem.tool && openButton(problem.tool)}
          <Button variant="quiet" onClick={() => setProblem(null)}>
            Close
          </Button>
        </Notice>
      )}
    </>
  );

  function showPage() {
    if (backup) {
      const plan = planRestore(backup, tools, readPins());
      return (
        <RestorePanel
          key={backup.id}
          words={previewWords(plan, NAMES)}
          madeAt={dayInWords(backup.madeAt)}
          problem={problem}
          onAdd={handleAdd}
          onFile={handleFile}
          onCancel={() => {
            setBackup(null);
            setProblem(null);
          }}
        />
      );
    }
    if (total === 0) {
      return (
        <div>
          <EmptyState
            heading="Bring your work with you"
            text={`${damaged.length > 0 ? 'There is nothing else to back up.' : 'Nothing is saved yet.'} Once you have work, this page lists it from every tool, and gives you one backup file of all of it. Do you have such a file from another computer? Restore it here. It is read in this browser and never uploaded.`}
          >
            {fileButton('primary')}
            <Button variant="quiet" to="/">
              See all tools
            </Button>
          </EmptyState>
          <div className={styles.group}>
            <TellMissing />
          </div>
        </div>
      );
    }
    return (
      <div className={styles.page}>
        <h1>Your work</h1>
        <p>
          {things(total)} in {count(lists.length, 'tool')}. Press one to open
          it. You change and delete it in its tool.
        </p>
        <div className={styles.buttons}>
          <Button variant="quiet" onClick={handleDownload}>
            Download a backup of everything
          </Button>
          {fileButton('quiet')}
        </div>
        <p className={styles.small}>
          The file holds everything you typed, so keep it where you keep your
          other work. It doesn&apos;t have the samples, what you opened last, or
          files that you opened in a tool.
        </p>
        {lists.map(({ id, name, items }) => (
          <section key={id} className={styles.group}>
            <h2 id={`work-${id}`}>{name}</h2>
            <WorkList items={items} labelledBy={`work-${id}`} />
          </section>
        ))}
        <div className={styles.group}>
          <TellMissing />
        </div>
      </div>
    );
  }

  return (
    <>
      <Workspace
        title={!backup && total === 0 ? 'Your work' : undefined}
        notice={notice}
        editor={showPage()}
      />
      <Toast
        ref={toastRef}
        toasts={
          restored
            ? [{ ...restored, action: 'Undo', onAction: handleUndo }]
            : []
        }
        onClose={closeToast}
      />
    </>
  );
}
