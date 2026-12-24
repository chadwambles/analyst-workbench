import { Fragment, useCallback, useRef, useState } from 'react';
import AgentInstructions from '../../components/AgentInstructions.jsx';
import Button from '../../components/Button.jsx';
import Callout from '../../components/Callout.jsx';
import CountBar from '../../components/CountBar.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import FileButton from '../../components/FileButton.jsx';
import ImportPanel from '../../components/ImportPanel.jsx';
import ItemList from '../../components/ItemList.jsx';
import Notice from '../../components/Notice.jsx';
import Panel from '../../components/Panel.jsx';
import SampleNote from '../../components/SampleNote.jsx';
import SaveNotice from '../../components/SaveNotice.jsx';
import TitleField from '../../components/TitleField.jsx';
import Toast from '../../components/Toast.jsx';
import Workspace from '../../components/Workspace.jsx';
import { copyText, downloadFile, toCsv } from '../../lib/export.js';
import { newId } from '../../lib/ids.js';
import { useEditorScreen } from '../../lib/useEditorScreen.js';
import { useSavedWork } from '../../lib/useSavedWork.js';
import {
  backupName,
  csvRows,
  readBackup,
  restoreQuestion,
  toBackup,
  toMarkdown,
} from './exports.js';
import FactList from './FactList.jsx';
import { readoutsFromCsv, readoutsFromText } from './import.js';
import styles from './index.module.css';
import {
  addFact,
  addImported,
  addReadout,
  changePart,
  copyReadout,
  countLabels,
  createReadout,
  CSV_COLUMNS,
  deleteFacts,
  deleteReadout,
  EMPTY,
  isFull,
  isSameWork,
  isSavedWork,
  moveFact,
  nextStep,
  readoutStatus,
  renameReadout,
  restoreFact,
  restoreReadout,
  selectReadout,
  STATUS,
  TITLE_LIMIT,
  undoImport,
  UNTITLED,
  updateFact,
  updateReadout,
} from './logic.js';
import NeedFields from './NeedFields.jsx';
import { addSeveral } from './paste.js';
import ReasonFields from './ReasonFields.jsx';
import skill from './SKILL.md?raw';
import Versions from './Versions.jsx';

const TOOL_ID = 'readout-builder';
const TOOL_NAME = 'Readout builder';
const HOME = `/tools/${TOOL_ID}`;
const GUIDE = `${HOME}/guide`;
const SAMPLE = `${HOME}/sample`;
const now = () => new Date().toISOString();

// saveAs and samples are only for the page with sample readouts.
export default function ReadoutBuilder({ saveAs = TOOL_ID, samples }) {
  const work = useSavedWork(saveAs, {
    empty: samples ?? EMPTY,
    isValid: isSavedWork,
    isSame: isSameWork,
  });
  const { data } = work;
  // Under 700px the editor covers the list, so the screen tracks which shows.
  const { editorOpen, openEditor, closeEditor } = useEditorScreen();
  // The readout just made, so its title is ready to change.
  const [createdId, setCreatedId] = useState(null);
  // The fact just added, so its words are ready to type in.
  const [newFactId, setNewFactId] = useState(null);
  const [importing, setImporting] = useState(false);

  // The last delete, paste or import, while it can be undone: { id, message,
  // readoutId, held, addedIds, deletedFrom, importedInto, importedIds }. held is a
  // deleted fact, as { fact, index }. deletedFrom is the work from before a readout
  // was deleted, and importedInto from before an import.
  const [undoable, setUndoable] = useState(null);
  const toastRef = useRef(null);
  const editorRef = useRef(null);
  // What just happened, with nothing to undo: { id, message }.
  const [done, setDone] = useState(null);
  const closeToast = useCallback((id) => {
    const keepOthers = (toast) => (toast?.id === id ? null : toast);
    setUndoable(keepOthers);
    setDone(keepOthers);
  }, []);
  // An export that failed, or a backup to ask about: { id, message, backup }.
  const [ask, setAsk] = useState(null);
  // What is in the boxes for adding several facts, by readout. A box without text
  // here is closed.
  const [pasted, setPasted] = useState({});

  const readout =
    data.readouts.find(({ id }) => id === data.selectedId) ?? data.readouts[0];

  // Work from another tab may no longer have the readout of a deleted fact, or may
  // still have what was deleted. A full readout has no room for a fact to come
  // back to.
  const changed = data.readouts.find(({ id }) => id === undoable?.readoutId);
  function canStillUndo({ held, deletedFrom, importedIds }) {
    if (importedIds) return true;
    if (deletedFrom) return !changed;
    if (!changed || !held) return changed;
    return (
      !isFull(changed) && !changed.facts.some(({ id }) => id === held.fact.id)
    );
  }
  const canUndo = undoable && canStillUndo(undoable);

  function clearFocusTargets() {
    setCreatedId(null);
    setNewFactId(null);
    setImporting(false);
  }

  function handleNew() {
    const created = createReadout(newId(), now());
    work.update((current) => addReadout(current, created));
    clearFocusTargets();
    setCreatedId(created.id);
    openEditor();
  }

  function handleSelect(id) {
    work.update((current) => selectReadout(current, id));
    clearFocusTargets();
    openEditor();
  }

  function editReadout(change) {
    work.update((current) => updateReadout(current, readout.id, change, now()));
    // Taking a paste or an import back would now lose what was just typed or chosen.
    const { addedIds, importedIds } = undoable ?? {};
    if (!addedIds && !importedIds?.includes(readout.id)) return;
    const chosen = (item) =>
      JSON.stringify(
        importedIds
          ? item
          : item.facts.filter(({ id }) => addedIds.includes(id)),
      );
    if (chosen(change(readout)) !== chosen(readout)) setUndoable(null);
  }

  function handleAddFact() {
    const id = newId();
    editReadout((item) => addFact(item, id));
    setNewFactId(id);
  }

  // Goes to the field, or adds a fact.
  function handleNextStep({ fieldId, isTitle }) {
    if (isTitle) {
      const title = editorRef.current.querySelector('input');
      title.focus();
      // The first title is there to be typed over.
      return title.select();
    }
    if (!fieldId) return handleAddFact();
    editorRef.current.querySelector(`[data-field-id="${fieldId}"]`).focus();
  }

  function handleMoveFact(id, place) {
    editReadout((item) => moveFact(item, id, place));
    if (undoable?.addedIds?.includes(id)) setUndoable(null);
  }

  // Returns a problem in words, or null.
  function handleAddSeveral(text) {
    const result = addSeveral(readout, text, newId);
    if (result.problem) return result.problem;
    editReadout(() => result.readout);
    setUndoable({
      id: newId(),
      message: result.message,
      readoutId: readout.id,
      addedIds: result.ids,
    });
    return null;
  }

  function handleDeleteFact(id) {
    const index = readout.facts.findIndex((fact) => fact.id === id);
    editReadout((item) => deleteFacts(item, [id]));
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      readoutId: readout.id,
      held: { fact: readout.facts[index], index },
    });
  }

  function handleDeleteReadout() {
    const { id } = readout;
    // The pressed button is about to go. From here, Tab goes to Undo.
    toastRef.current.focus();
    work.update((current) => deleteReadout(current, id));
    // With nothing left to replace, there is nothing to ask.
    if (data.readouts.length === 1) setAsk(null);
    setDone(null);
    clearFocusTargets();
    closeEditor();
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      readoutId: id,
      deletedFrom: data,
    });
  }

  function handleDuplicate() {
    const copy = copyReadout(readout, newId, now());
    work.update((current) => addReadout(current, copy));
    clearFocusTargets();
    setCreatedId(copy.id);
    openEditor();
  }

  function handleBringBack(event) {
    // The pressed button is about to go.
    event.currentTarget.closest('main').focus({ preventScroll: true });
    setUndoable(null);
    work.update(() => samples);
  }

  function handleImport() {
    clearFocusTargets();
    setImporting(true);
    openEditor();
  }

  function handleCancelImport() {
    setImporting(false);
    closeEditor();
  }

  function handleAddImported(readouts) {
    const after = addImported(data, readouts, newId, now());
    work.update(() => after);
    clearFocusTargets();
    openEditor();
    setUndoable({
      id: newId(),
      message:
        readouts.length === 1
          ? 'Added 1 readout.'
          : `Added ${readouts.length} readouts.`,
      importedInto: data,
      importedIds: after.readouts
        .slice(data.readouts.length)
        .map(({ id }) => id),
    });
  }

  // Undo of a paste or an import would now take away what the other tab saved.
  // Undo of a delete only ever adds, so it can stay.
  function handleLoadSaved() {
    work.loadSaved();
    setUndoable((toast) =>
      toast?.addedIds || toast?.importedIds ? null : toast,
    );
  }

  function handleUndo() {
    const { importedInto, importedIds } = undoable;
    if (importedIds) {
      work.update((current) => undoImport(current, importedInto, importedIds));
      clearFocusTargets();
      setUndoable(null);
      return closeEditor();
    }
    const { readoutId, held, addedIds, deletedFrom } = undoable;
    const undo = (item) =>
      held ? restoreFact(item, held) : deleteFacts(item, addedIds);
    work.update((current) =>
      deletedFrom
        ? restoreReadout(current, deletedFrom, readoutId)
        : selectReadout(
            updateReadout(current, readoutId, undo, now()),
            readoutId,
          ),
    );
    clearFocusTargets();
    // Focus goes to the fact that came back.
    setNewFactId(held?.fact.id ?? null);
    setUndoable(null);
    openEditor();
  }

  const sayFailed = (message) => setAsk({ id: newId(), message });

  // what: in a sentence, such as "readout". message: what to say when it worked.
  async function handleCopy(text, what, message = 'Copied.') {
    const { status } = await copyText(text);
    if (status !== 'ok') {
      // The last copy is not the one that was asked for now.
      setDone(null);
      return sayFailed(
        `The ${what} could not be copied. Your browser blocked it.`,
      );
    }
    setAsk(null);
    setDone({ id: newId(), message });
  }

  function handleDownload(name, content, type) {
    const { status } = downloadFile(name, content, type);
    if (status !== 'ok') return sayFailed('The download could not be started.');
    setAsk(null);
  }

  function handleBackupFile({ status, text }) {
    const backup = status === 'ok' ? readBackup(text) : null;
    if (!backup) {
      return sayFailed(
        'That file could not be read as a backup. Nothing has changed.',
      );
    }
    if (data.readouts.length === 0) {
      // The pressed button is about to go.
      document.querySelector('main').focus({ preventScroll: true });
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

  const notice = (samples || work.problem || ask) && (
    <>
      {samples && <SampleNote items="readouts" own={HOME} />}
      {work.problem && (
        <SaveNotice
          toolId={saveAs}
          items="readouts"
          work={{ ...work, loadSaved: handleLoadSaved }}
        />
      )}
      {ask?.backup && (
        <Notice
          key={ask.id}
          takeFocus
          message={restoreQuestion(
            data.readouts.length,
            ask.backup.readouts.length,
          )}
        >
          <Button variant="white" onClick={() => restore(ask.backup)}>
            Replace my readouts
          </Button>
          <Button variant="white" onClick={() => setAsk(null)}>
            Cancel
          </Button>
        </Notice>
      )}
      {ask && !ask.backup && (
        <Notice key={ask.id} takeFocus message={ask.message}>
          <Button variant="white" onClick={() => setAsk(null)}>
            Close
          </Button>
        </Notice>
      )}
    </>
  );

  const restoreButton = (
    <FileButton accept=".json,application/json" onRead={handleBackupFile}>
      Restore backup
    </FileButton>
  );

  const importButton = (
    <Button variant="quiet" onClick={handleImport}>
      Import readouts
    </Button>
  );

  const instructions = (
    <AgentInstructions
      skill={skill}
      task="shape a readout"
      item="a readout"
      guide={GUIDE}
      onCopied={() => setDone({ id: newId(), message: 'Copied.' })}
    />
  );

  // The back button on a phone closes the editor, and this with it.
  const importPanel = importing && editorOpen && (
    <ImportPanel
      item="readout"
      items="readouts"
      pasteHint='Readouts in the "Copy as Markdown" layout. Each one starts with a heading, then a line for each part, then a numbered line for each fact.'
      readFile={readoutsFromCsv}
      readText={readoutsFromText}
      onAdd={handleAddImported}
      onCancel={handleCancelImport}
    />
  );

  if (!readout) {
    return (
      <>
        <Workspace
          title={TOOL_NAME}
          notice={notice}
          editor={
            importPanel || (
              <EmptyState
                heading="Tell both the same story"
                more={instructions}
                text="A readout is a short update on your work. List the facts once, and get one version for your sponsor, who pays for the work or can stop it, and one for the team that does it."
              >
                <Button onClick={handleNew}>Start your first readout</Button>
                {samples ? (
                  <Button variant="quiet" onClick={handleBringBack}>
                    Bring back the sample readouts
                  </Button>
                ) : (
                  <Button
                    variant="quiet"
                    to={SAMPLE}
                    onClick={() => window.scrollTo(0, 0)}
                  >
                    See it with sample readouts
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

  const next = nextStep(readout);

  return (
    <>
      <Workspace
        title={TOOL_NAME}
        notice={notice}
        itemsLabel="Your readouts"
        backLabel="Back to your readouts"
        editorOpen={editorOpen}
        onBack={closeEditor}
        items={
          <ItemList
            heading="Your readouts"
            newLabel="New readout"
            items={data.readouts.map((item) => {
              const status = readoutStatus(item);
              return {
                id: item.id,
                title: item.title,
                status,
                ready: status === STATUS.ready,
              };
            })}
            selectedId={readout.id}
            onSelect={handleSelect}
            onNew={handleNew}
            footer={
              <div className={styles.actions}>
                {importButton}
                <Button
                  variant="quiet"
                  onClick={() =>
                    handleDownload(
                      backupName(new Date()),
                      toBackup(data),
                      'application/json',
                    )
                  }
                >
                  Download backup
                </Button>
                {restoreButton}
              </div>
            }
          />
        }
        editor={
          importPanel || (
            <Panel
              footer={<CountBar counts={countLabels(readout)} guide={GUIDE} />}
            >
              <div ref={editorRef} className={styles.editor}>
                <Fragment key={readout.id}>
                  <div className={styles.top}>
                    <div className={styles.title}>
                      <TitleField
                        label="Readout title"
                        autoFocus={readout.id === createdId}
                        limit={TITLE_LIMIT}
                        title={readout.title}
                        renamed={readout.title !== UNTITLED}
                        onRename={(title) =>
                          editReadout((item) => renameReadout(item, title))
                        }
                      />
                    </div>
                    <div className={styles.exports}>
                      <div className={styles.actions}>
                        <Button
                          variant="quiet"
                          onClick={() =>
                            handleCopy(toMarkdown(readout), 'readout')
                          }
                        >
                          Copy as Markdown
                        </Button>
                        <Button
                          variant="quiet"
                          onClick={() =>
                            handleDownload(
                              'readouts.csv',
                              toCsv(CSV_COLUMNS, csvRows(data)),
                              'text/csv;charset=utf-8',
                            )
                          }
                        >
                          Download CSV
                        </Button>
                      </div>
                      <p className={styles.hint}>
                        For your own notes. Holds both versions and your
                        reasons.
                      </p>
                    </div>
                  </div>
                  {next && (
                    <Callout
                      label="What is missing"
                      message={next.message}
                      action={next.action}
                      onAction={() => handleNextStep(next)}
                    />
                  )}
                  <ReasonFields
                    readout={readout}
                    onChange={(part, value) =>
                      editReadout((item) => changePart(item, part, value))
                    }
                  />
                  <FactList
                    readout={readout}
                    newId={newFactId}
                    pasted={pasted[readout.id]}
                    onPaste={(text) => {
                      // Undo of an import would take the text with it.
                      if (undoable?.importedIds?.includes(readout.id))
                        setUndoable(null);
                      setPasted((all) => ({ ...all, [readout.id]: text }));
                    }}
                    onAdd={handleAddFact}
                    onAddSeveral={handleAddSeveral}
                    onChange={(id, part, value) =>
                      editReadout((item) => updateFact(item, id, part, value))
                    }
                    onMove={handleMoveFact}
                    onDelete={handleDeleteFact}
                  />
                  <NeedFields
                    readout={readout}
                    onChange={(part, value) =>
                      editReadout((item) => changePart(item, part, value))
                    }
                  />
                  <Versions
                    readout={readout}
                    onCopy={(reader, text) =>
                      handleCopy(
                        text,
                        `version for the ${reader}`,
                        `Copied for the ${reader}.`,
                      )
                    }
                  />
                </Fragment>
                <div className={styles.actions}>
                  <Button variant="quiet" onClick={handleDuplicate}>
                    Duplicate readout
                  </Button>
                  <Button variant="quiet" once onClick={handleDeleteReadout}>
                    Delete readout
                  </Button>
                </div>
                {instructions}
              </div>
            </Panel>
          )
        }
      />
      {toast}
    </>
  );
}
