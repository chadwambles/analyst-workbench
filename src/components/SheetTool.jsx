import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { flushSync } from 'react-dom';
import { focusPage } from '../lib/focusPage.js';
import { FILE_LIMIT } from '../lib/import.js';
import { copyText, downloadFile, toCsv } from '../lib/export.js';
import {
  goToCharacter,
  goToField,
  goToLine,
  goToPlace,
} from '../lib/goToField.js';
import { newId } from '../lib/ids.js';
import { isTyping } from '../lib/isTyping.js';
import { showWhole } from '../lib/useWholeFocus.js';
import {
  addSeveral,
  closedInBackup,
  fromCsv,
  fromText,
  readBackup,
} from '../lib/sheet/in.js';
import {
  backupName,
  csvColumns,
  csvRows,
  restoreQuestion,
  toBackup,
  toMarkdown,
} from '../lib/sheet/out.js';
import * as sheets from '../lib/sheet/work.js';
import { useEditorScreen } from '../lib/useEditorScreen.js';
import { useSavedWork } from '../lib/useSavedWork.js';
import AgentInstructions from './AgentInstructions.jsx';
import Button from './Button.jsx';
import { useDropPlace } from './dropPlaces.js';
import EmptyState from './EmptyState.jsx';
import { FoundRowsContext } from './foundRows.js';
import FileButton from './FileButton.jsx';
import Folded from './Folded.jsx';
import ImportPanel from './ImportPanel.jsx';
import ItemList from './ItemList.jsx';
import Menu from './Menu.jsx';
import NextBar from './NextBar.jsx';
import Notice from './Notice.jsx';
import SampleNote from './SampleNote.jsx';
import SaveNotice from './SaveNotice.jsx';
import SheetFields from './SheetFields.jsx';
import SheetTable from './SheetTable.jsx';
import { skipSecondClick } from './skipSecondClick.js';
import styles from './SheetTool.module.css';
import TitleField from './TitleField.jsx';
import Toast from './Toast.jsx';
import Workspace from './Workspace.jsx';

const now = () => new Date().toISOString();
const countWords = ({ item, items }, number) =>
  `${number} ${number === 1 ? item : items}`;

// The whole screen of a tool whose items have fields and tables. sheet: what it
// holds, see lib/sheet/work.js. saveAs and samples are only for the page with
// samples. view: how it looks and what it says.
//
// {
//   name, titleLabel, csvName, pasteHint
//   isPrivate: the title isn't checked for spelling, see TitleField
//   empty: { heading, text }
//   skill: { text, task, item }, see AgentInstructions
//   nextStep(item): { message, action, goTo } or null. goTo is 'title', the name
//     of a table to add a row to, { within, row, part } for a field in a folded section,
//     by the data-place of that, { add: table, parts } for a row that starts with
//     those parts, { part } for a field, { row, part },
//     { line, part } for a line in a field, whose place goes to Show as went,
//     { part, at } for a character in a field, and { part, marks } for a field with a part
//     of the formula it is about, which both go to Show as went,
//     { place } for something that isn't a field, by its data-place, also with marks,
//     or { press } for the words on a button of the tool's own, or its data-press,
//     or { show, part }, which goes to Show as went and leaves the rest to it
//   starts: [{ words, hint, parts }], the ways to start one, when a button that only
//     says "Start your first list" isn't enough. parts: what it starts with
//   exports: [{ words, text(item), what, goTo }], more to copy than Markdown. With goTo
//     it goes to where that is copied. text gives null
//     when there is nothing to copy, and then it isn't there
//   counts(item): [{ id, count, words }]
//   mark(item): a word behind its title in the list, such as "Look again", or nothing
//   copiedNote(item): what to say after "Copied." when the Markdown leaves something out
//   downloadNote(items): the same for a file with all of them
//   parts: { [part]: ... }, see SheetFields
//   importAsks: see asks in ImportPanel
//   file: { words, accept, limit, about, isIt(text), read(text) } for a tool that also
//     takes files that are not its own CSV, see ImportPanel. isIt: whether a text is
//     such a file, and read: the same as fromCsv
//   tells: { item(item), all(items) }, what is in an export, in words. It is asked about
//     once before the first one, and again when there is more to say
//   refuseFile(file, hasItems): what to say about a dropped file that isn't taken here
//   downloads: [{ words, isShown(item), before(item), Show }], for a download with a
//     page of its own. Show gets item, was, what before gave when it was chosen,
//     onClose and onDone
//   layout: what the editor shows, in order. Each can have isShown(item), and is { rows, heading, hint } for
//     fields, { table, ... } for a table, see SheetTable, which can have
//     isShown(item), onChanged(item, id, part, value), about a row before it changes, and
//     settle(after, before, id, part), which gives the item with what else has to change,
//     and undoesAnswers, when an answer can replace what the visitor wrote, or
//     { fold, place, parts, summary(item), startsOpen(item) } for a section that folds.
//     isEmptyAtFirst: see Folded. startsAgain(item): when this changes, it is as open as at the start. Or { Show } for a part of the tool's own. It gets item, change(change), tidy(change), the same for what the tool does by itself, changeAll(change, message, place, isOnTop, givesWay), for a
//     change to many rows at once that Undo takes back whole, addRows(table, [parts]),
//     copy(text, what), download(name, content, type), went, rows: { newId, newPart,
//     add(table, parts), remove(table, id) } for a table that it shows itself,
//     isSaved, whether the last save worked,
//     sayFailed(message), or with '' to take it away, and goTo(goTo), which goes
//     there as the bar at the bottom does, and start(make), which opens a new item: what
//     make gives for an empty one.
// }
// The first row that a change of everything took away.
function rowThatIsBack(before, item) {
  const rows = Object.values(before).filter(Array.isArray).flat();
  const isThere = new Set(
    Object.values(item ?? {})
      .filter(Array.isArray)
      .flatMap((all) => all.map(({ id }) => id)),
  );
  return rows.find(({ id }) => id && !isThere.has(id))?.id ?? null;
}

export default function SheetTool({
  toolId,
  sheet,
  view,
  saveAs = toolId,
  samples,
}) {
  const home = `/tools/${toolId}`;
  const guide = `${home}/guide`;
  const { key, item: one, items: many } = sheet;
  const work = useSavedWork(saveAs, {
    empty: samples ?? sheets.emptyOf(sheet),
    isValid: (saved) => sheets.isSavedWork(sheet, saved),
    isSame: (a, b) => sheets.isSameWork(sheet, a, b),
    complete: (saved) => sheets.withNewParts(sheet, saved),
    ...(sheet.savedOf && {
      toSave: (own) => sheets.savedData(sheet, own),
      withUnsaved: (saved, was) => sheets.withUnsaved(sheet, saved, was),
    }),
  });
  const { data } = work;
  const all = data[key];
  // Under 700px the editor covers the list, so the screen tracks which shows.
  const { editorOpen, openEditor, closeEditor } = useEditorScreen();
  // The item just made, so its title is ready to change.
  const [createdId, setCreatedId] = useState(null);
  // The row just added, so its words are ready to type in.
  const [newRowId, setNewRowId] = useState(null);
  const [newPart, setNewPart] = useState();
  const [importing, setImporting] = useState(false);
  // The download that has a page of its own, while it is open: { Show, was }.
  const [page, setPage] = useState(null);
  // What a button went to in a field: { line }, { at } or { marks }.
  const [went, setWent] = useState(null);

  // The last delete, paste or import, while it can be undone: { id, message,
  // itemId, held, table, addedIds, deletedFrom, importedInto, importedIds }. held
  // is a deleted row, see holdRow. deletedFrom is the work from before an item was
  // deleted, and importedInto from before an import.
  const [undoable, setUndoable] = useState(null);
  const toastRef = useRef(null);
  const editorRef = useRef(null);
  const exportRef = useRef(null);
  // What the visitor read about what is in an export.
  const told = useRef(new Set());
  // A new row takes the focus, and a message may lie over the end of the page.
  useEffect(() => {
    const active = document.activeElement;
    if (newRowId && editorRef.current?.contains(active)) showWhole(active);
  }, [newRowId]);
  // What just happened, with nothing to undo: { id, message }.
  const [done, setDone] = useState(null);
  const closeToast = useCallback((id) => {
    const keepOthers = (toast) => (toast?.id === id ? null : toast);
    setUndoable(keepOthers);
    setDone(keepOthers);
  }, []);
  // An export that failed, or a backup to ask about: { id, message, isQuiet,
  // backup, about }. isQuiet: it came while the visitor was typing. about: the
  // item it is true for, as it was then.
  const [asked, setAsk] = useState(null);
  // What is in the boxes for adding several rows, by item and table. A box
  // without text here is closed.
  const [pasted, setPasted] = useState({});
  // The rows where something was found, by the list that says so.
  const [found, setFound] = useState({});
  const reportFound = useCallback(
    (listId, ids) => setFound((lists) => ({ ...lists, [listId]: ids })),
    [],
  );
  const foundRows = useMemo(
    () => ({ ids: new Set(Object.values(found).flat()), report: reportFound }),
    [found, reportFound],
  );

  const item = all.find(({ id }) => id === data.selectedId) ?? all[0];

  // Work from another tab may no longer have the item of a deleted row, or may
  // still have what was deleted. A full table has no room for a row to come back
  // to.
  const changed = all.find(({ id }) => id === undoable?.itemId);
  function canStillUndo({ held, deletedFrom, importedIds }) {
    if (importedIds) return true;
    if (deletedFrom) return !changed;
    return changed && (!held || sheets.canRestoreRow(sheet, changed, held));
  }
  const canUndo = undoable && canStillUndo(undoable);

  function clearFocusTargets() {
    setCreatedId(null);
    setNewRowId(null);
    setImporting(false);
    setPage(null);
  }

  function open(created) {
    work.update((current) => sheets.addItem(sheet, current, created));
    clearFocusTargets();
    setCreatedId(created.id);
    openEditor();
  }

  function handleSelect(id) {
    work.update((current) => sheets.selectItem(sheet, current, id));
    clearFocusTargets();
    openEditor();
  }

  function edit(change) {
    work.update((current) =>
      sheets.updateItem(sheet, current, item.id, change, now()),
    );
    // Taking a paste or an import back would now lose what was just typed or chosen.
    const { table, addedIds, importedIds, before } = undoable ?? {};
    if (before && change(item) !== item) setUndoable(null);
    if (!addedIds && !importedIds?.includes(item.id)) return;
    const chosen = (own) =>
      JSON.stringify(
        importedIds
          ? own
          : [
              own[table].filter(({ id }) => addedIds.includes(id)),
              sheets.pointersTo(sheet, own, table, addedIds),
            ],
      );
    if (chosen(change(item)) !== chosen(item)) setUndoable(null);
  }

  // For what the tool does by itself, such as dropping what is no longer used. Undo stays.
  const tidy = (change) =>
    work.update((current) =>
      sheets.updateItem(sheet, current, item.id, change, now()),
    );

  // place: the data-place of what the focus goes to after Undo.
  // isOnTop: when Undo still waits for the same place, it goes back to before both.
  // givesWay: not when a deleted row or item can still come back. That is worth more.
  function changeAll(change, message, place, isOnTop, givesWay) {
    if (givesWay && canUndo && (undoable.held || undoable.deletedFrom))
      return edit(change);
    const isSame =
      isOnTop &&
      undoable?.before &&
      undoable.itemId === item.id &&
      undoable.place === place;
    edit(change);
    setUndoable({
      id: newId(),
      message,
      itemId: item.id,
      before: isSame ? undoable.before : item,
      place,
    });
  }

  const changeField = (part, value) =>
    edit((own) => sheets.changeField(sheet, own, part, value));

  // Puts the focus in a new row, at the first thing that is not filled in yet.
  function startIn(table, row) {
    const { parts } = sheet.tables[table];
    setNewRowId(row.id);
    setNewPart(Object.keys(parts).find((part) => row[part] === ''));
  }

  function handleAddRow(table, parts) {
    const { limit, items: rows } = sheet.tables[table];
    if (sheets.isFull(sheet, item, table)) {
      const message = `No more can be added. The limit is ${limit} ${rows}.`;
      return setAsk({ id: newId(), message, about: item });
    }
    const row = sheets.newRow(sheet, table, newId(), parts);
    edit((own) => sheets.addRows(own, table, [row]));
    startIn(table, row);
  }

  // Goes to the field, or adds a row.
  function handleNextStep({ goTo }) {
    if (goTo === 'title') {
      const title = editorRef.current.querySelector('[data-title]');
      title.focus();
      // The first title is there to be typed over.
      return title.select();
    }
    if (typeof goTo === 'string') return handleAddRow(goTo);
    if (goTo.add) return handleAddRow(goTo.add, goTo.parts);
    if (goTo.show) return flushSync(() => setWent({ ...goTo, at: newId() }));
    if (goTo.press) {
      return [...editorRef.current.querySelectorAll('button')]
        .find(
          (button) =>
            (button.dataset.press ?? button.textContent) === goTo.press,
        )
        ?.click();
    }
    if (goTo.place) {
      goToPlace(editorRef.current, goTo.place);
      if (goTo.marks) setWent({ marks: goTo.marks, place: goTo.place });
      return;
    }
    // Only the row, and no field of it: Ctrl+Z is the browser's in a field, and ours here.
    if (goTo.row && !goTo.part)
      return editorRef.current
        .querySelector(`[data-row="${CSS.escape(goTo.row)}"] [data-number]`)
        ?.focus();
    // What is in a folded section can be there only once that is open.
    if (goTo.within) goToPlace(editorRef.current, goTo.within);
    const { row = item.id, part } = goTo;
    goToField(editorRef.current, `${row}-${part}`);
    if (goTo.line) {
      goToLine(document.activeElement, goTo.line);
      setWent({ line: goTo.line });
    }
    if (goTo.at !== undefined) {
      goToCharacter(document.activeElement, goTo.at);
      setWent({ at: goTo.at });
    }
    if (goTo.marks) setWent({ marks: goTo.marks });
  }

  function handleMoveRow(table, id, place) {
    edit((own) => sheets.moveRow(own, table, id, place));
    if (undoable?.addedIds?.includes(id)) setUndoable(null);
  }

  // Adds rows that the tool worked out, as many as fit. all: [{ [part]: value }].
  function handleAddWorked(table, all) {
    const { limit, item: row, items: rows } = sheet.tables[table];
    const added = all
      .slice(0, Math.max(0, limit - item[table].length))
      .map((parts) => sheets.newRow(sheet, table, newId(), parts));
    if (added.length === 0) return;
    edit((own) => sheets.addRows(own, table, added));
    // The button may be gone now.
    startIn(table, added[0]);
    setUndoable({
      id: newId(),
      message: `Added ${countWords({ item: row, items: rows }, added.length)}.`,
      itemId: item.id,
      table,
      addedIds: added.map(({ id }) => id),
    });
  }

  // Returns a problem in words, or null.
  function handleAddSeveral({ table, addPasted }, text) {
    const result = addPasted
      ? addPasted(item, table, text, newId)
      : addSeveral(sheet, item, table, text, newId);
    if (result.problem) return result.problem;
    // More than one table changed, so Undo takes back the whole.
    if (!result.ids) {
      changeAll(() => result.item, result.message);
      return null;
    }
    edit(() => result.item);
    // Rows can bring one of another table with them, such as a new lane.
    const isMore = Object.keys(sheet.tables).some(
      (other) => other !== table && result.item[other] !== item[other],
    );
    setUndoable({
      id: newId(),
      message: result.message,
      itemId: item.id,
      ...(isMore ? { before: item } : { table, addedIds: result.ids }),
    });
    return null;
  }

  function handleDeleteRow(table, id) {
    const held = sheets.holdRow(sheet, item, table, id);
    edit((own) => sheets.deleteRows(sheet, own, table, [id]));
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      itemId: item.id,
      held,
      was: item,
    });
  }

  function handleDelete() {
    const { id } = item;
    // The pressed button is about to go. From here, Tab goes to Undo.
    toastRef.current.focus();
    work.update((current) => sheets.deleteItem(sheet, current, id));
    // With nothing left to replace, there is nothing to ask.
    if (all.length === 1) setAsk(null);
    setDone(null);
    clearFocusTargets();
    closeEditor();
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      itemId: id,
      deletedFrom: data,
    });
  }

  function handleBringBack() {
    // The pressed button is about to go.
    focusPage();
    setUndoable(null);
    work.update(() => samples);
  }

  function handleImport() {
    clearFocusTargets();
    setImporting(true);
    openEditor();
  }

  useDropPlace({
    words: `Drop it to import ${many}`,
    items: many,
    isOwn: (text) =>
      Boolean(readBackup(sheet, text) ?? closedInBackup(sheet, text)),
    hasItems: all.length > 0,
    refuse: (file) => view.refuseFile?.(file, all.length > 0),
    limit: view.file?.limit ?? FILE_LIMIT,
    takes: view.file?.isIt,
    take(file) {
      handleImport();
      setImporting(file);
    },
  });

  function handleCancelImport() {
    setImporting(false);
    closeEditor();
  }

  function handleAddImported(imported) {
    const after = sheets.addImported(sheet, data, imported, newId, now());
    work.update(() => after);
    clearFocusTargets();
    openEditor();
    setUndoable({
      id: newId(),
      message: `Added ${countWords(sheet, imported.length)}.`,
      importedInto: data,
      importedIds: after[key].slice(all.length).map(({ id }) => id),
    });
  }

  // Undo of a paste, an import or a new order would now take away what the other tab saved.
  // Undo of a delete only ever adds, so it can stay.
  function handleLoadSaved() {
    work.loadSaved();
    setUndoable((toast) =>
      toast?.addedIds || toast?.importedIds || toast?.before ? null : toast,
    );
  }

  function handleUndo() {
    const { importedInto, importedIds } = undoable;
    if (importedIds) {
      work.update((current) =>
        sheets.undoImport(sheet, current, importedInto, importedIds),
      );
      clearFocusTargets();
      setUndoable(null);
      return closeEditor();
    }
    const { itemId, held, was, table, addedIds, deletedFrom, before, place } =
      undoable;
    const undo = (own) => {
      if (before) return before;
      if (!held) return sheets.deleteRows(sheet, own, table, addedIds);
      const after = sheets.restoreRow(sheet, own, held);
      return sheet.bringBack?.(after, was, held.row.id) ?? after;
    };
    work.update((current) =>
      deletedFrom
        ? sheets.restoreItem(sheet, current, deletedFrom, itemId)
        : sheets.selectItem(
            sheet,
            sheets.updateItem(sheet, current, itemId, undo, now()),
            itemId,
          ),
    );
    clearFocusTargets();
    // Focus goes to the row that came back.
    setNewRowId(
      held?.row.id ?? (before ? rowThatIsBack(before, changed) : null),
    );
    setNewPart(undefined);
    setUndoable(null);
    openEditor();
    if (place) requestAnimationFrame(() => goToPlace(editorRef.current, place));
  }

  const sayFailed = (message) =>
    setAsk(message ? { id: newId(), message, isQuiet: isTyping() } : null);

  // what: in a sentence, such as "list". html: see copyText. Tells if it worked.
  async function handleCopy(text, what = one, note = '', html) {
    const { status } = await copyText(text, html);
    if (status !== 'ok') {
      // The last copy is not the one that was asked for now.
      setDone(null);
      sayFailed(`The ${what} could not be copied. Your browser blocked it.`);
      return false;
    }
    setAsk(null);
    setDone({ id: newId(), message: `Copied.${note ? ` ${note}` : ''}` });
    return true;
  }

  function handleDownload(name, content, type) {
    const { status } = downloadFile(name, content, type);
    if (status !== 'ok') return sayFailed('The download could not be started.');
    setAsk(null);
    const note = view.downloadNote?.(all);
    if (note) setDone({ id: newId(), message: note });
  }

  function handleBackupFile({ status, text }) {
    const backup = status === 'ok' ? readBackup(sheet, text) : null;
    if (!backup) {
      return sayFailed(
        (status === 'ok' && closedInBackup(sheet, text)) ||
          'That file could not be read as a backup. Nothing has changed.',
      );
    }
    if (all.length === 0) {
      // The pressed button is about to go.
      focusPage();
      return restore(backup);
    }
    setAsk({ id: newId(), backup });
  }

  function restore(backup) {
    work.update(() => backup);
    clearFocusTargets();
    closeEditor();
    setAsk(null);
    // This is about work that has been replaced.
    setUndoable(null);
    setDone({ id: newId(), message: 'Backup restored.' });
  }

  const toast = (
    <Toast
      ref={toastRef}
      toasts={[
        done,
        canUndo && {
          id: undoable.id,
          message: undoable.message,
          action: 'Undo',
          onAction: handleUndo,
        },
      ].filter(Boolean)}
      onClose={closeToast}
    />
  );

  const ask = asked?.about && asked.about !== item ? null : asked;
  const notice = (samples || work.problem || ask) && (
    <>
      {samples && <SampleNote items={many} own={home} />}
      {work.problem && (
        <SaveNotice
          toolId={saveAs}
          items={many}
          work={{ ...work, loadSaved: handleLoadSaved }}
        />
      )}
      {ask?.backup && (
        <Notice
          key={ask.id}
          isQuestion
          takeFocus
          message={restoreQuestion(sheet, all.length, ask.backup[key].length)}
        >
          <Button variant="quiet" onClick={() => restore(ask.backup)}>
            Replace my {many}
          </Button>
          <Button variant="quiet" onClick={() => setAsk(null)}>
            Cancel
          </Button>
        </Notice>
      )}
      {ask?.onAgree && (
        <div data-tells>
          <Notice key={ask.id} isQuestion takeFocus message={ask.message}>
            <Button variant="quiet" once onClick={ask.onAgree}>
              {ask.words}
            </Button>
            <Button variant="quiet" onClick={closeTelling}>
              Cancel
            </Button>
          </Notice>
        </div>
      )}
      {ask && !ask.backup && !ask.onAgree && (
        <Notice key={ask.id} takeFocus={!ask.isQuiet} message={ask.message}>
          <Button variant="quiet" onClick={() => setAsk(null)}>
            Close
          </Button>
        </Notice>
      )}
    </>
  );

  const start = (make) => open(make(sheets.createItem(sheet, newId(), now())));
  const newItem = (parts) => start((own) => ({ ...own, ...parts }));
  // Back to the button that asked.
  function closeTelling() {
    flushSync(() => setAsk(null));
    exportRef.current?.querySelector('button')?.focus();
  }
  // Exports only after the visitor read what is in them.
  function withTelling(words, says, run) {
    if (!says || told.current.has(says)) return run();
    const onAgree = () => {
      told.current.add(says);
      closeTelling();
      run();
    };
    // After a change it would export what was there before.
    return setAsk({ id: newId(), message: says, words, onAgree, about: item });
  }
  const starts = view.starts ?? [{ words: `Start your first ${one}` }];

  const restoreButton = (
    <FileButton accept=".json,application/json" onRead={handleBackupFile}>
      Restore backup
    </FileButton>
  );

  const importButton = (
    <Button variant="quiet" onClick={handleImport}>
      Import {many}
    </Button>
  );

  const instructions = (
    <AgentInstructions
      skill={view.skill.text}
      task={view.skill.task}
      item={view.skill.item}
      before={view.skill.before}
      useOnce={view.skill.useOnce}
      guide={guide}
      onCopied={() => setDone({ id: newId(), message: 'Copied.' })}
    />
  );

  // The back button on a phone closes the editor, and this with it.
  const importPanel = importing && editorOpen && (
    <ImportPanel
      item={one}
      items={many}
      pasteHint={view.pasteHint}
      readFile={(text) =>
        view.file?.isIt(text) ? view.file.read(text) : fromCsv(sheet, text)
      }
      file={view.file}
      readText={(text) => fromText(sheet, text)}
      asks={view.importAsks}
      statusOf={(value) => {
        const status = sheet.status(value);
        return { status, ready: sheets.isReady(sheet, status) };
      }}
      dropped={importing}
      onAdd={handleAddImported}
      onCancel={handleCancelImport}
    />
  );

  // Back to the button it was opened with, which comes back too.
  function handleClosePage() {
    flushSync(() => setPage(null));
    exportRef.current?.querySelector('button').focus();
  }
  const cover =
    importPanel ||
    // Work from another tab can leave nothing to download.
    (page && item && page.isShown(item) && (
      <page.Show
        key={item.id}
        item={item}
        was={page.was}
        onClose={handleClosePage}
        onDone={() => {
          handleClosePage();
          setAsk(null);
        }}
      />
    ));

  if (!item) {
    return (
      <>
        <Workspace
          title={view.name}
          notice={notice}
          editor={
            importPanel || (
              <EmptyState
                heading={view.empty.heading}
                more={instructions}
                text={view.empty.text}
              >
                {starts.map(({ words, parts }, index) => (
                  <Button
                    key={words}
                    variant={index === 0 ? 'primary' : 'quiet'}
                    onClick={(event) => {
                      skipSecondClick(event.nativeEvent);
                      newItem(parts);
                    }}
                  >
                    {words}
                  </Button>
                ))}
                {samples ? (
                  <Button variant="quiet" onClick={handleBringBack}>
                    Bring back the sample {many}
                  </Button>
                ) : (
                  <Button
                    variant="quiet"
                    to={`${home}/sample`}
                    onClick={() => window.scrollTo(0, 0)}
                  >
                    See it with sample {many}
                  </Button>
                )}
                {importButton}
                {restoreButton}
              </EmptyState>
            )
          }
        />
        {toast}
      </>
    );
  }

  const next = view.nextStep(item);

  function showPart(part, index) {
    const { rows, table, Show, fold } = part;
    if (part.isShown?.(item) === false) return null;
    if (fold) {
      return (
        <Folded
          key={`${fold}-${part.startsAgain?.(item) ?? ''}`}
          heading={fold}
          place={part.place}
          summary={part.summary?.(item)}
          startsOpen={part.startsOpen?.(item)}
          isEmptyAtFirst={part.isEmptyAtFirst}
        >
          {part.parts.map(showPart)}
        </Folded>
      );
    }
    if (rows) {
      return (
        <SheetFields
          key={part.heading}
          sheet={sheet}
          item={item}
          view={part}
          parts={view.parts}
          onChange={changeField}
        />
      );
    }
    if (Show) {
      return (
        <Show
          key={index}
          item={item}
          change={edit}
          tidy={tidy}
          changeAll={changeAll}
          addRows={handleAddWorked}
          copy={handleCopy}
          download={handleDownload}
          sayFailed={sayFailed}
          went={went}
          start={start}
          rows={{
            newId: newRowId,
            newPart,
            add: handleAddRow,
            remove: handleDeleteRow,
          }}
          goTo={(goTo) => handleNextStep({ goTo })}
          isSaved={work.problem === null}
        />
      );
    }
    const box = `${item.id}-${table}`;
    return (
      <SheetTable
        key={table}
        sheet={sheet}
        item={item}
        table={table}
        view={part}
        newId={newRowId}
        newPart={newPart}
        pasted={pasted[box]}
        onPaste={(text) => {
          // Undo of an import would take the text with it.
          if (undoable?.importedIds?.includes(item.id)) setUndoable(null);
          setPasted((boxes) => ({ ...boxes, [box]: text }));
        }}
        onAdd={() => handleAddRow(table, part.newRow?.(item))}
        onAddSeveral={(text) => handleAddSeveral(part, text)}
        onChangeAll={changeAll}
        onChange={(id, name, value, isAnswer) => {
          // One that is chosen again is not one to bring back.
          setUndoable((toast) =>
            toast?.held
              ? {
                  ...toast,
                  held: sheets.withoutPointer(toast.held, table, id, name),
                }
              : toast,
          );
          part.onChanged?.(item, id, name, value);
          const change = (own) => {
            const after = sheets.changeRow(sheet, own, table, id, name, value);
            return part.settle?.(after, own, id, name) ?? after;
          };
          const was = item[table].find((row) => row.id === id)?.[name] ?? '';
          const isOwnText =
            !sheet.tables[table].parts[name].choices &&
            was.trim() !== '' &&
            was !== value;
          if (part.undoesAnswers && isAnswer && isOwnText)
            changeAll(change, 'Your text was replaced.');
          else edit(change);
        }}
        // A button of a row that changes more than that row. See rowActions in SheetTable.
        onAct={(act) => {
          const { item: after, message, goTo, problem } = act(item);
          if (problem) return sayFailed(problem);
          flushSync(() => changeAll(() => after, message));
          handleNextStep({ goTo });
        }}
        onMove={(id, place) => handleMoveRow(table, id, place)}
        onDelete={(id) => handleDeleteRow(table, id)}
      />
    );
  }

  return (
    <>
      <Workspace
        title={view.name}
        notice={notice}
        itemsLabel={`Your ${many}`}
        backLabel={`Back to your ${many}`}
        editorOpen={editorOpen}
        onBack={closeEditor}
        items={
          <ItemList
            heading={`Your ${many}`}
            newLabel={`New ${one}`}
            items={all.map((own) => {
              const status = sheet.status(own);
              return {
                id: own.id,
                title: own.title,
                status,
                ready: sheets.isReady(sheet, status),
                mark: view.mark?.(own),
              };
            })}
            selectedId={item.id}
            onSelect={handleSelect}
            onNew={() => newItem(starts[0].parts)}
            ways={
              starts.length > 1 &&
              starts.map(({ words, hint, parts }) => ({
                words,
                hint,
                onPick: () => newItem(parts),
              }))
            }
            menu={[
              { words: `Import ${many}`, onPick: handleImport },
              {
                words: 'Download backup',
                onPick: () =>
                  withTelling('Download backup', view.tells?.all(all), () =>
                    handleDownload(
                      backupName(sheet, new Date()),
                      toBackup(sheets.savedData(sheet, data)),
                      'application/json',
                    ),
                  ),
              },
              {
                words: 'Restore backup',
                accept: '.json,application/json',
                onRead: handleBackupFile,
              },
            ]}
          />
        }
        heading={
          !cover && (
            <TitleField
              key={item.id}
              label={view.titleLabel}
              autoFocus={item.id === createdId}
              isPrivate={view.isPrivate}
              limit={sheets.TITLE_LIMIT}
              title={item.title}
              renamed={item.title !== sheet.untitled}
              onRename={(title) =>
                edit((own) => sheets.renameItem(sheet, own, title))
              }
            />
          )
        }
        actions={
          !cover && (
            <>
              <span ref={exportRef} className={styles.export}>
                <Menu
                  label="Export"
                  choices={[
                    {
                      words: 'Copy as Markdown',
                      onPick: () =>
                        withTelling(
                          'Copy as Markdown',
                          view.tells?.item(item),
                          () =>
                            handleCopy(
                              toMarkdown(
                                sheet,
                                sheet.savedOf?.(item) ?? item,
                                sheet.leftOut?.(item),
                              ),
                              one,
                              view.copiedNote?.(item),
                            ),
                        ),
                    },
                    ...(view.exports ?? [])
                      .filter(({ text }) => text(item) !== null)
                      .map(({ words, text, what, goTo }) => ({
                        words,
                        onPick: () =>
                          goTo
                            ? handleNextStep({ goTo })
                            : handleCopy(text(item), what),
                      })),
                    {
                      words: 'Download CSV',
                      onPick: () =>
                        withTelling('Download CSV', view.tells?.all(all), () =>
                          handleDownload(
                            view.csvName,
                            toCsv(
                              csvColumns(sheet),
                              csvRows(sheet, sheets.savedData(sheet, data)),
                            ),
                            'text/csv;charset=utf-8',
                          ),
                        ),
                    },
                    ...(view.downloads ?? [])
                      .filter(({ isShown }) => isShown(item))
                      .map(({ words, isShown, before, Show }) => ({
                        words,
                        onPick: () =>
                          setPage({ Show, isShown, was: before?.(item) }),
                      })),
                  ]}
                />
              </span>
              <Menu
                name={`More for this ${one}`}
                choices={[
                  {
                    words: `Duplicate ${one}`,
                    onPick: () =>
                      open(sheets.copyItem(sheet, item, newId, now())),
                  },
                  { words: `Delete ${one}`, once: true, onPick: handleDelete },
                ]}
              />
            </>
          )
        }
        counts={cover ? undefined : view.counts(item)}
        bar={
          !cover && (
            <NextBar
              next={next}
              onNext={() => handleNextStep(next)}
              status={sheet.status(item)}
              ready={sheets.isReady(sheet, sheet.status(item))}
              counts={view.counts(item)}
              guide={guide}
            />
          )
        }
        editorRef={editorRef}
        editor={
          <>
            {cover}
            {/* It stays, so that a file or a text that isn't used yet is still there
                after "Cancel". */}
            <div className={styles.editor} hidden={Boolean(cover)}>
              <Fragment key={item.id}>
                <FoundRowsContext value={foundRows}>
                  {view.layout.map(showPart)}
                </FoundRowsContext>
              </Fragment>

              {instructions}
            </div>
          </>
        }
      />
      {toast}
    </>
  );
}
