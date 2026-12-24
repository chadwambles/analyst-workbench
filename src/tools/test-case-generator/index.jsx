import { Fragment, useCallback, useRef, useState } from 'react';
import AgentInstructions from '../../components/AgentInstructions.jsx';
import Button from '../../components/Button.jsx';
import Callout from '../../components/Callout.jsx';
import ChecksTable from '../../components/ChecksTable.jsx';
import CountBar from '../../components/CountBar.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import FileButton from '../../components/FileButton.jsx';
import ImportPanel from '../../components/ImportPanel.jsx';
import ItemList from '../../components/ItemList.jsx';
import Notice from '../../components/Notice.jsx';
import Panel from '../../components/Panel.jsx';
import Pill from '../../components/Pill.jsx';
import SampleNote from '../../components/SampleNote.jsx';
import SaveNotice from '../../components/SaveNotice.jsx';
import SentenceBuilder from '../../components/SentenceBuilder.jsx';
import TitleField from '../../components/TitleField.jsx';
import Toast from '../../components/Toast.jsx';
import Workspace from '../../components/Workspace.jsx';
import { copyText, downloadFile, toCsv } from '../../lib/export.js';
import { newId } from '../../lib/ids.js';
import { useEditorScreen } from '../../lib/useEditorScreen.js';
import { useSavedWork } from '../../lib/useSavedWork.js';
import DraftSection from './DraftSection.jsx';
import { setsFromCsv, setsFromText } from './import.js';
import styles from './index.module.css';
import {
  addCase,
  addImported,
  addSet,
  backupName,
  casePrompt,
  copiedMessage,
  copySet,
  countLabels,
  CSV_COLUMNS,
  csvRows,
  createSet,
  deleteCase,
  deleteSet,
  draftCases,
  draftMessage,
  EMPTY,
  hasLimit,
  isLimitPart,
  isSameWork,
  isSavedWork,
  KINDS,
  LIMITS,
  nextStep,
  outdatedCases,
  readBackup,
  removeLimit,
  renameSet,
  restoreCase,
  restoreLimit,
  restoreQuestion,
  restoreSet,
  RULE_LIMIT,
  selectSet,
  setRule,
  setStatus,
  STATUS,
  stillOutdated,
  TITLE_LIMIT,
  toBackup,
  toMarkdown,
  undoDraft,
  undoImport,
  updateCase,
  updateSet,
} from './logic.js';
import skill from './SKILL.md?raw';

const TOOL_ID = 'test-case-generator';
const TOOL_NAME = 'Test case generator';
const HOME = '/tools/test-case-generator';
const GUIDE = `${HOME}/guide`;
const SAMPLE = `${HOME}/sample`;
const CASE_COLUMNS = [
  ['setup', 'Set up'],
  ['steps', 'Steps'],
  ['data', 'Test data'],
  ['expected', 'Expected result'],
].map(([part, label]) => ({
  part,
  label,
  prompt: ({ kind }) => casePrompt(kind, part),
  limit: LIMITS[part],
}));
const now = () => new Date().toISOString();

// saveAs and samples are only for the page with sample test sets.
export default function TestCaseGenerator({ saveAs = TOOL_ID, samples }) {
  const work = useSavedWork(saveAs, {
    empty: samples ?? EMPTY,
    isValid: isSavedWork,
    isSame: isSameWork,
  });
  const { data } = work;
  // Under 700px the editor covers the list, so the screen tracks which shows.
  const { editorOpen, openEditor, closeEditor } = useEditorScreen();
  // The set just made, so its rule is ready to type in.
  const [createdId, setCreatedId] = useState(null);
  // The case just added, so its set up is ready to type in.
  const [newCaseId, setNewCaseId] = useState(null);
  // The copy just made, so its title is ready to change.
  const [copiedId, setCopiedId] = useState(null);
  // Whether the import panel is where the editor goes.
  const [importing, setImporting] = useState(false);
  const editorRef = useRef(null);

  // The last delete, draft, removed limit or import, while it can be undone:
  // { id, message, undo, caseId, draftedIn, draftedIds, isLimit,
  // importedIds }.
  const [undoable, setUndoable] = useState(null);
  // What just happened, with nothing to undo: { id, message }.
  const [done, setDone] = useState(null);
  // For each set, the cases that may not fit its new limit, as they were.
  const [outdated, setOutdated] = useState({});
  // An export that failed, or a backup to ask about: { id, message, backup }.
  const [ask, setAsk] = useState(null);
  const toastRef = useRef(null);
  const closeToast = useCallback((id) => {
    const keepOthers = (toast) => (toast?.id === id ? null : toast);
    setUndoable(keepOthers);
    setDone(keepOthers);
  }, []);

  const set =
    data.sets.find(({ id }) => id === data.selectedId) ?? data.sets[0];

  const offerUndo = (action) => setUndoable({ id: newId(), ...action });

  function clearFocusTargets() {
    setCreatedId(null);
    setCopiedId(null);
    setNewCaseId(null);
    setImporting(false);
  }

  function handleNew() {
    const created = createSet(newId(), now());
    work.update((current) => addSet(current, created));
    clearFocusTargets();
    setCreatedId(created.id);
    openEditor();
  }

  function handleSelect(id) {
    work.update((current) => selectSet(current, id));
    clearFocusTargets();
    openEditor();
  }

  function editSet(change) {
    work.update((current) => updateSet(current, set.id, change, now()));
    // Taking the import back would now lose what was just typed.
    if (JSON.stringify(change(set)) !== JSON.stringify(set)) {
      setUndoable((toast) =>
        toast?.importedIds?.includes(set.id) ? null : toast,
      );
    }
  }

  // For Undo: edits the set it is about, and opens it again.
  const editIn = (current, id, change) =>
    selectSet(updateSet(current, id, change, now()), id);

  const editCheck = (change) =>
    editSet((item) => ({ ...item, check: change(item.check) }));

  const sayOutdated = (id, cases) =>
    setOutdated((current) => ({ ...current, [id]: cases }));

  function handleCheckChange(part, text) {
    editCheck((check) => ({ ...check, [part]: text }));
    // Bringing back the old limit would now lose what was just typed.
    if (isLimitPart(part)) {
      setUndoable((toast) => (toast?.isLimit ? null : toast));
    }
  }

  function handleAddCase(kind) {
    const id = newId();
    editSet((item) => addCase(item, id, kind));
    setNewCaseId(id);
  }

  // Goes to the empty field, or adds the case that is missing.
  function handleNextStep({ kind, fieldId }) {
    if (!fieldId) return handleAddCase(kind);
    editorRef.current.querySelector(`[data-field-id="${fieldId}"]`).focus();
  }

  // Returns how many cases were added.
  function handleDraft() {
    const result = draftCases(set, newId);
    const message = draftMessage(result);
    sayOutdated(set.id, outdatedCases(set));
    editSet(() => result.set);
    if (result.added === 0) {
      setDone({ id: newId(), message });
      return 0;
    }
    setDone(null);
    offerUndo({
      message,
      undo: (current) =>
        editIn(current, set.id, (item) => undoDraft(item, result.ids, set)),
      draftedIn: set.id,
      draftedIds: result.ids,
    });
    return result.added;
  }

  function handleRemoveLimit() {
    const { id, check: before } = set;
    editCheck(removeLimit);
    if (!hasLimit(before)) return;
    offerUndo({
      message: 'Limit removed.',
      undo: (current) =>
        editIn(current, id, (item) => ({
          ...item,
          check: restoreLimit(item.check, before),
        })),
      isLimit: true,
    });
  }

  function handleCaseChange(id, part, value) {
    const item = set.cases.find((one) => one.id === id);
    editSet((current) => updateCase(current, id, part, value));
    // Taking the draft back would now lose what was just typed.
    if (item[part] !== value) {
      setUndoable((toast) => (toast?.draftedIds?.includes(id) ? null : toast));
    }
  }

  function handleDeleteCase(caseId) {
    const before = set;
    editSet((item) => deleteCase(item, caseId));
    offerUndo({
      message: 'Deleted.',
      caseId,
      undo: (current) =>
        editIn(current, before.id, (item) => restoreCase(item, before, caseId)),
    });
  }

  function handleDeleteSet() {
    const before = data;
    const { id } = set;
    // The pressed button is about to go. From here, Tab goes to Undo.
    toastRef.current.focus();
    work.update((current) => deleteSet(current, id));
    // With nothing left to replace, there is nothing to ask.
    if (data.sets.length === 1) setAsk(null);
    clearFocusTargets();
    closeEditor();
    offerUndo({
      message: 'Deleted.',
      undo: (current) => restoreSet(current, before, id),
    });
  }

  function handleDuplicate() {
    const copy = copySet(set, newId, now());
    work.update((current) => addSet(current, copy));
    clearFocusTargets();
    setCopiedId(copy.id);
    openEditor();
  }

  function handleUndo() {
    const { undo, draftedIn, caseId, importedIds } = undoable;
    work.update(undo);
    if (draftedIn) sayOutdated(draftedIn, []);
    clearFocusTargets();
    // Focus goes to the case that came back.
    setNewCaseId(caseId ?? null);
    setUndoable(null);
    if (importedIds) closeEditor();
    else openEditor();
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

  function handleAddImported(sets) {
    const before = data;
    const after = addImported(before, sets, newId, now());
    work.update(() => after);
    clearFocusTargets();
    openEditor();
    offerUndo({
      message:
        sets.length === 1
          ? 'Added 1 test set.'
          : `Added ${sets.length} test sets.`,
      undo: (current) => undoImport(current, before, after),
      importedIds: after.sets.slice(before.sets.length).map(({ id }) => id),
    });
  }

  function handleBringBack(event) {
    // The pressed button is about to go.
    event.currentTarget.closest('main').focus({ preventScroll: true });
    setUndoable(null);
    setOutdated({});
    work.update(() => samples);
  }

  // Undo of a draft, a limit or an import would now take away what the other
  // tab saved.
  // Undo of a delete only ever adds, so it can stay.
  function handleLoadSaved() {
    work.loadSaved();
    setUndoable((toast) =>
      toast?.draftedIds || toast?.isLimit || toast?.importedIds ? null : toast,
    );
    setOutdated({});
  }

  const sayFailed = (message) => setAsk({ id: newId(), message });

  async function handleCopy() {
    const { status } = await copyText(toMarkdown(set));
    if (status !== 'ok') {
      return sayFailed(
        'The test set could not be copied. Your browser blocked it.',
      );
    }
    setAsk(null);
    setDone({ id: newId(), message: copiedMessage(set) });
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
    if (data.sets.length === 0) {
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
    // These are about work that has been replaced.
    setUndoable(null);
    setOutdated({});
    setDone({ id: newId(), message: 'Backup restored.' });
  }

  const toast = (
    <Toast
      ref={toastRef}
      toasts={[
        done,
        undoable && {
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
      {samples && <SampleNote items="test sets" own={HOME} />}
      {work.problem && (
        <SaveNotice
          toolId={TOOL_ID}
          items="test sets"
          work={{ ...work, loadSaved: handleLoadSaved }}
        />
      )}
      {ask?.backup && (
        <Notice
          key={ask.id}
          takeFocus
          message={restoreQuestion(data.sets.length, ask.backup.sets.length)}
        >
          <Button variant="white" onClick={() => restore(ask.backup)}>
            Replace my test sets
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
      Import test sets
    </Button>
  );

  const agentInstructions = (
    <AgentInstructions
      skill={skill}
      task="write test cases"
      item="test cases"
      guide={GUIDE}
      onCopied={() => setDone({ id: newId(), message: 'Copied.' })}
    />
  );

  // The back button on a phone closes the editor, and this with it.
  const importPanel = importing && editorOpen && (
    <ImportPanel
      item="test set"
      items="test sets"
      pasteHint='Test sets in the "Copy as Markdown" layout. Each one starts with a heading, then a line with the rule.'
      readFile={setsFromCsv}
      readText={setsFromText}
      onAdd={handleAddImported}
      onCancel={handleCancelImport}
    />
  );

  if (!set) {
    return (
      <>
        <Workspace
          title={TOOL_NAME}
          notice={notice}
          editor={
            importPanel || (
              <EmptyState
                heading="Write the test cases that prove a rule"
                more={agentInstructions}
                text="Turn one rule into the test cases that prove it. Say what you are testing, and see which cases are still missing."
              >
                <Button onClick={handleNew}>Write your first test set</Button>
                {samples ? (
                  <Button variant="quiet" onClick={handleBringBack}>
                    Bring back the sample test sets
                  </Button>
                ) : (
                  <Button
                    variant="quiet"
                    to={SAMPLE}
                    onClick={() => window.scrollTo(0, 0)}
                  >
                    See it with sample test sets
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

  const next = nextStep(set);

  const workspace = (
    <Workspace
      title={TOOL_NAME}
      notice={notice}
      itemsLabel="Your test sets"
      backLabel="Back to your test sets"
      editorOpen={editorOpen}
      onBack={closeEditor}
      items={
        <ItemList
          heading="Your test sets"
          newLabel="New test set"
          items={data.sets.map((item) => {
            const status = setStatus(item);
            return {
              id: item.id,
              title: item.title,
              status,
              ready: status === STATUS.ready,
            };
          })}
          selectedId={set.id}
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
          <Panel footer={<CountBar counts={countLabels(set)} guide={GUIDE} />}>
            <div ref={editorRef} className={styles.editor}>
              <Fragment key={set.id}>
                <div className={styles.top}>
                  <div className={styles.title}>
                    <TitleField
                      label="Test set title"
                      autoFocus={set.id === copiedId}
                      limit={TITLE_LIMIT}
                      title={set.title}
                      renamed={set.renamed}
                      onRename={(title) =>
                        editSet((item) => renameSet(item, title))
                      }
                    />
                  </div>
                  <div className={styles.actions}>
                    <Button variant="quiet" onClick={handleCopy}>
                      Copy as Markdown
                    </Button>
                    <Button
                      variant="quiet"
                      onClick={() =>
                        handleDownload(
                          'test-cases.csv',
                          toCsv(CSV_COLUMNS, csvRows(data)),
                          'text/csv;charset=utf-8',
                        )
                      }
                    >
                      Download CSV
                    </Button>
                  </div>
                </div>
                <SentenceBuilder
                  label="The rule"
                  autoFocus={set.id === createdId}
                  onChange={(_, text) => editSet((item) => setRule(item, text))}
                  segments={[
                    'Rule: ',
                    {
                      id: 'rule',
                      label: 'What are you testing?',
                      prompt: 'what are you testing?',
                      limit: RULE_LIMIT,
                      value: set.rule,
                    },
                  ]}
                />
                <DraftSection
                  check={set.check}
                  hasCases={set.cases.length > 0}
                  outdated={stillOutdated(outdated[set.id] ?? [], set)}
                  onChange={handleCheckChange}
                  onRemoveLimit={handleRemoveLimit}
                  onDraft={handleDraft}
                />
                <ChecksTable
                  name="Test cases"
                  item="case"
                  checks={set.cases}
                  kinds={KINDS}
                  columns={CASE_COLUMNS}
                  newId={newCaseId}
                  onAdd={() => handleAddCase()}
                  onChange={handleCaseChange}
                  onDelete={handleDeleteCase}
                />
                {next && (
                  <Callout
                    label="What is missing"
                    pill={
                      next.kind && (
                        <Pill color={KINDS[next.kind].color}>
                          {KINDS[next.kind].words}
                        </Pill>
                      )
                    }
                    message={next.message}
                    action={next.action}
                    onAction={() => handleNextStep(next)}
                  />
                )}
              </Fragment>
              <div className={styles.actions}>
                <Button variant="quiet" onClick={handleDuplicate}>
                  Duplicate test set
                </Button>
                <Button variant="quiet" once onClick={handleDeleteSet}>
                  Delete test set
                </Button>
              </div>
              {agentInstructions}
            </div>
          </Panel>
        )
      }
    />
  );

  return (
    <>
      {workspace}
      {toast}
    </>
  );
}
