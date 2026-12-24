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
  toRankedList,
} from './exports.js';
import { rankingsFromCsv, rankingsFromText } from './import.js';
import styles from './index.module.css';
import {
  addImported,
  addOption,
  addRanking,
  changeMethod,
  changeMustReason,
  changeReachUnit,
  copyRanking,
  countLabels,
  createRanking,
  CSV_COLUMNS,
  deleteOptions,
  deleteRanking,
  EMPTY,
  isFull,
  isSameWork,
  isSavedWork,
  nextStep,
  renameRanking,
  restoreOption,
  restoreRanking,
  selectRanking,
  STATUS,
  pickOptions,
  rankingStatus,
  TITLE_LIMIT,
  undoImport,
  UNTITLED,
  updateOption,
  updateRanking,
} from './logic.js';
import { isFilled } from './values.js';
import MethodFields from './MethodFields.jsx';
import OptionList from './OptionList.jsx';
import OrderTable from './OrderTable.jsx';
import { addSeveral } from './paste.js';
import skill from './SKILL.md?raw';

const TOOL_ID = 'prioritization-scorer';
const TOOL_NAME = 'Prioritization scorer';
const HOME = `/tools/${TOOL_ID}`;
const GUIDE = `${HOME}/guide`;
const SAMPLE = `${HOME}/sample`;
const now = () => new Date().toISOString();

// saveAs and samples are only for the page with sample rankings.
export default function PrioritizationScorer({ saveAs = TOOL_ID, samples }) {
  const work = useSavedWork(saveAs, {
    empty: samples ?? EMPTY,
    isValid: isSavedWork,
    isSame: isSameWork,
  });
  const { data } = work;
  // Under 700px the editor covers the list, so the screen tracks which shows.
  const { editorOpen, openEditor, closeEditor } = useEditorScreen();
  // The ranking just made, so its title is ready to change.
  const [createdId, setCreatedId] = useState(null);
  // R3. The method chosen last, for the next new ranking.
  const [lastMethod, setLastMethod] = useState(null);
  // The option just added, so its name is ready to type in.
  const [newOptionId, setNewOptionId] = useState(null);
  // Whether the import panel is where the editor goes.
  const [importing, setImporting] = useState(false);

  // The last delete, paste or import, while it can be undone:
  // { id, message, rankingId, held, addedIds, deletedFrom, importedInto,
  // importedIds }. held is a deleted option, as { option, index }. deletedFrom is
  // the work from before a ranking was deleted, and importedInto from before an
  // import.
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
  // What is in the boxes for adding several options, by ranking. A box without
  // text here is closed.
  const [pasted, setPasted] = useState({});

  const ranking =
    data.rankings.find(({ id }) => id === data.selectedId) ?? data.rankings[0];

  // Work from another tab may no longer have the ranking of a deleted option, or
  // may still have a deleted ranking. A full ranking has no room for an option to
  // come back to.
  const changed = data.rankings.find(({ id }) => id === undoable?.rankingId);
  const canUndo =
    undoable &&
    (undoable.importedIds ||
      (undoable.deletedFrom
        ? !changed
        : changed && !(undoable.held && isFull(changed))));

  function clearFocusTargets() {
    setCreatedId(null);
    setNewOptionId(null);
    setImporting(false);
  }

  function handleNew() {
    const created = createRanking(
      newId(),
      now(),
      lastMethod ?? ranking?.method,
    );
    work.update((current) => addRanking(current, created));
    clearFocusTargets();
    setCreatedId(created.id);
    openEditor();
  }

  function handleSelect(id) {
    work.update((current) => selectRanking(current, id));
    clearFocusTargets();
    openEditor();
  }

  function editRanking(change) {
    work.update((current) => updateRanking(current, ranking.id, change, now()));
    // Taking a paste or an import back would now lose what was just typed.
    const { addedIds, importedIds } = undoable ?? {};
    if (!addedIds && !importedIds?.includes(ranking.id)) return;
    const typed = (item) =>
      JSON.stringify(importedIds ? item : pickOptions(item, addedIds));
    if (typed(change(ranking)) !== typed(ranking)) setUndoable(null);
  }

  function handleAddOption() {
    const id = newId();
    editRanking((item) => addOption(item, id));
    setNewOptionId(id);
  }

  // Goes to the field, or adds an option.
  function handleNextStep({ fieldId }) {
    if (!fieldId) return handleAddOption();
    editorRef.current.querySelector(`[data-field-id="${fieldId}"]`).focus();
  }

  // Returns a problem in words, or null.
  function handleAddSeveral(text) {
    const {
      problem,
      ranking: after,
      ids,
      message,
    } = addSeveral(ranking, text, newId);
    if (problem) return problem;
    editRanking(() => after);
    setUndoable({
      id: newId(),
      message,
      rankingId: ranking.id,
      addedIds: ids,
    });
    return null;
  }

  function handleDeleteOption(id) {
    const index = ranking.options.findIndex((option) => option.id === id);
    editRanking((item) => deleteOptions(item, [id]));
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      rankingId: ranking.id,
      held: { option: ranking.options[index], index },
    });
  }

  function handleDeleteRanking() {
    const { id } = ranking;
    // The pressed button is about to go. From here, Tab goes to Undo.
    toastRef.current.focus();
    work.update((current) => deleteRanking(current, id));
    // With nothing left to replace, there is nothing to ask.
    if (data.rankings.length === 1) setAsk(null);
    // There is no open ranking to take it from now.
    if (data.rankings.length === 1) setLastMethod(ranking.method);
    clearFocusTargets();
    setDone(null);
    closeEditor();
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      rankingId: id,
      deletedFrom: data,
    });
  }

  function handleDuplicate() {
    const copy = copyRanking(ranking, newId, now());
    work.update((current) => addRanking(current, copy));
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

  function handleAddImported(rankings) {
    const after = addImported(data, rankings, newId, now());
    work.update(() => after);
    clearFocusTargets();
    openEditor();
    setUndoable({
      id: newId(),
      message:
        rankings.length === 1
          ? 'Added 1 ranking.'
          : `Added ${rankings.length} rankings.`,
      importedInto: data,
      importedIds: after.rankings
        .slice(data.rankings.length)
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
    const { rankingId, held, addedIds, deletedFrom } = undoable;
    const undo = (item) =>
      held ? restoreOption(item, held) : deleteOptions(item, addedIds);
    work.update((current) =>
      deletedFrom
        ? restoreRanking(current, deletedFrom, rankingId)
        : selectRanking(
            updateRanking(current, rankingId, undo, now()),
            rankingId,
          ),
    );
    clearFocusTargets();
    // Focus goes to the option that came back.
    setNewOptionId(held?.option.id ?? null);
    setUndoable(null);
    openEditor();
  }

  const sayFailed = (message) => setAsk({ id: newId(), message });

  async function handleCopy(text, what) {
    const { status } = await copyText(text);
    if (status !== 'ok') {
      return sayFailed(
        `The ${what} could not be copied. Your browser blocked it.`,
      );
    }
    setAsk(null);
    setDone({ id: newId(), message: 'Copied.' });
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
    if (data.rankings.length === 0) {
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
      {samples && <SampleNote items="rankings" own={HOME} />}
      {work.problem && (
        <SaveNotice
          toolId={saveAs}
          items="rankings"
          work={{ ...work, loadSaved: handleLoadSaved }}
        />
      )}
      {ask?.backup && (
        <Notice
          key={ask.id}
          takeFocus
          message={restoreQuestion(
            data.rankings.length,
            ask.backup.rankings.length,
          )}
        >
          <Button variant="white" onClick={() => restore(ask.backup)}>
            Replace my rankings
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
      Import rankings
    </Button>
  );

  const instructions = (
    <AgentInstructions
      skill={skill}
      task="rank options"
      item="a ranking"
      guide={GUIDE}
      onCopied={() => setDone({ id: newId(), message: 'Copied.' })}
    />
  );

  // The back button on a phone closes the editor, and this with it.
  const importPanel = importing && editorOpen && (
    <ImportPanel
      item="ranking"
      items="rankings"
      pasteHint='Rankings in the "Copy as Markdown" layout. Each one starts with a heading, then its method, then a line for each option.'
      readFile={rankingsFromCsv}
      readText={rankingsFromText}
      onAdd={handleAddImported}
      onCancel={handleCancelImport}
    />
  );

  if (!ranking) {
    return (
      <>
        <Workspace
          title={TOOL_NAME}
          notice={notice}
          editor={
            importPanel || (
              <EmptyState
                heading="Put your options in order, and show why"
                more={instructions}
                text="List what you are choosing between and score it with RICE, WSJF or MoSCoW. Get a list in order, with the reason for every score."
              >
                <Button onClick={handleNew}>Start your first ranking</Button>
                {samples ? (
                  <Button variant="quiet" onClick={handleBringBack}>
                    Bring back the sample rankings
                  </Button>
                ) : (
                  <Button
                    variant="quiet"
                    to={SAMPLE}
                    onClick={() => window.scrollTo(0, 0)}
                  >
                    See it with sample rankings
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

  const next = nextStep(ranking);

  return (
    <>
      <Workspace
        title={TOOL_NAME}
        notice={notice}
        itemsLabel="Your rankings"
        backLabel="Back to your rankings"
        editorOpen={editorOpen}
        onBack={closeEditor}
        items={
          <ItemList
            heading="Your rankings"
            newLabel="New ranking"
            items={data.rankings.map((item) => {
              const status = rankingStatus(item);
              return {
                id: item.id,
                title: item.title,
                status,
                ready: status === STATUS.ready,
              };
            })}
            selectedId={ranking.id}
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
              footer={<CountBar counts={countLabels(ranking)} guide={GUIDE} />}
            >
              <div ref={editorRef} className={styles.editor}>
                <Fragment key={ranking.id}>
                  <div className={styles.top}>
                    <div className={styles.title}>
                      <TitleField
                        label="Ranking title"
                        autoFocus={ranking.id === createdId}
                        limit={TITLE_LIMIT}
                        title={ranking.title}
                        renamed={ranking.title !== UNTITLED}
                        onRename={(title) =>
                          editRanking((item) => renameRanking(item, title))
                        }
                      />
                    </div>
                    <div className={styles.actions}>
                      <Button
                        variant="quiet"
                        onClick={() =>
                          handleCopy(toMarkdown(ranking), 'ranking')
                        }
                      >
                        Copy as Markdown
                      </Button>
                      <Button
                        variant="quiet"
                        onClick={() =>
                          handleDownload(
                            'prioritization-scorer.csv',
                            toCsv(CSV_COLUMNS, csvRows(data)),
                            'text/csv;charset=utf-8',
                          )
                        }
                      >
                        Download CSV
                      </Button>
                    </div>
                  </div>
                  <MethodFields
                    ranking={ranking}
                    onMethod={(method) => {
                      editRanking((item) => changeMethod(item, method));
                      setLastMethod(method);
                    }}
                    onReachUnit={(text) =>
                      editRanking((item) => changeReachUnit(item, text))
                    }
                    onMustReason={(text) =>
                      editRanking((item) => changeMustReason(item, text))
                    }
                  />
                  <OptionList
                    ranking={ranking}
                    newId={newOptionId}
                    pasted={pasted[ranking.id]}
                    onPaste={(text) => {
                      // Undo of an import would take the text with it.
                      if (undoable?.importedIds?.includes(ranking.id))
                        setUndoable(null);
                      setPasted((all) => ({ ...all, [ranking.id]: text }));
                    }}
                    onAdd={handleAddOption}
                    onAddSeveral={handleAddSeveral}
                    onChange={(id, part, value) =>
                      editRanking((item) => updateOption(item, id, part, value))
                    }
                    onDelete={handleDeleteOption}
                  />
                  {next && (
                    <Callout
                      label="What is missing"
                      message={next.message}
                      action={next.action}
                      onAction={() => handleNextStep(next)}
                    />
                  )}
                  {ranking.options.some(({ name }) => isFilled(name)) && (
                    <OrderTable ranking={ranking}>
                      <Button
                        variant="quiet"
                        onClick={() =>
                          handleCopy(toRankedList(ranking), 'list')
                        }
                      >
                        Copy ranked list
                      </Button>
                    </OrderTable>
                  )}
                </Fragment>
                <div className={styles.actions}>
                  <Button variant="quiet" onClick={handleDuplicate}>
                    Duplicate ranking
                  </Button>
                  <Button variant="quiet" once onClick={handleDeleteRanking}>
                    Delete ranking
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
