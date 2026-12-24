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
import { matricesFromCsv, matricesFromText } from './import.js';
import styles from './index.module.css';
import {
  addImported,
  addMatrix,
  addRow,
  addSeveral,
  backupName,
  changeReference,
  copyMatrix,
  countLabels,
  createMatrix,
  CSV_COLUMNS,
  csvRows,
  deleteMatrix,
  deleteRows,
  EMPTY,
  isSameWork,
  isSavedWork,
  KINDS,
  matrixStatus,
  nextStep,
  pickRows,
  readBackup,
  renameMatrix,
  restoreMatrix,
  restoreQuestion,
  restoreRow,
  selectMatrix,
  STATUS,
  TITLE_LIMIT,
  toBackup,
  toCopiedTable,
  toMarkdown,
  trace,
  undoImport,
  UNTITLED,
  updateMatrix,
  updateRow,
} from './logic.js';
import MatrixTable from './MatrixTable.jsx';
import RowList from './RowList.jsx';
import skill from './SKILL.md?raw';

const TOOL_ID = 'traceability-matrix';
const TOOL_NAME = 'Traceability matrix';
const HOME = '/tools/traceability-matrix';
const GUIDE = `${HOME}/guide`;
const SAMPLE = `${HOME}/sample`;
const now = () => new Date().toISOString();

// saveAs and samples are only for the page with sample matrices.
export default function TraceabilityMatrix({ saveAs = TOOL_ID, samples }) {
  const work = useSavedWork(saveAs, {
    empty: samples ?? EMPTY,
    isValid: isSavedWork,
    isSame: isSameWork,
  });
  const { data } = work;
  // Under 700px the editor covers the list, so the screen tracks which shows.
  const { editorOpen, openEditor, closeEditor } = useEditorScreen();
  // The matrix or copy just made, so its title is ready to change.
  const [createdId, setCreatedId] = useState(null);
  // The row just added, so its text is ready to type in.
  const [newRowId, setNewRowId] = useState(null);

  // Whether the import panel is where the editor goes.
  const [importing, setImporting] = useState(false);

  // The last delete, paste or import, while it can be undone:
  // { id, message, matrixId, held, addedIds, before, importedIds }. held is a deleted row,
  // as { kind, row, index }. before is the work from before a matrix was
  // deleted, or before an import.
  const [undoable, setUndoable] = useState(null);
  const editorRef = useRef(null);
  // What just happened, with nothing to undo: { id, message }.
  const [done, setDone] = useState(null);
  const toastRef = useRef(null);
  const closeToast = useCallback((id) => {
    const keepOthers = (toast) => (toast?.id === id ? null : toast);
    setUndoable(keepOthers);
    setDone(keepOthers);
  }, []);
  // An export that failed, or a backup to ask about: { id, message, backup }.
  const [ask, setAsk] = useState(null);
  // What is in the boxes for adding several rows, by matrix and list. A box
  // without text here is closed.
  const [pasted, setPasted] = useState({});

  const matrix =
    data.matrices.find(({ id }) => id === data.selectedId) ?? data.matrices[0];

  // Work from another tab may no longer have the matrix of a deleted row, or
  // may still have a deleted matrix.
  const canUndo =
    undoable &&
    (undoable.importedIds ||
      data.matrices.some(({ id }) => id === undoable.matrixId) ===
        !undoable.before);

  // The deleted row of this matrix that can still come back.
  const held =
    undoable?.held && undoable.matrixId === matrix?.id
      ? [undoable.held.row]
      : [];

  function clearFocusTargets() {
    setCreatedId(null);
    setNewRowId(null);
    setImporting(false);
  }

  function handleNew() {
    const created = createMatrix(newId(), now());
    work.update((current) => addMatrix(current, created));
    clearFocusTargets();
    setCreatedId(created.id);
    openEditor();
  }

  function handleSelect(id) {
    work.update((current) => selectMatrix(current, id));
    clearFocusTargets();
    openEditor();
  }

  function editMatrix(change) {
    work.update((current) => updateMatrix(current, matrix.id, change, now()));
    // Taking a paste or an import back would now lose what was just typed.
    const { addedIds = [], importedIds = [] } = undoable ?? {};
    const typed = (item) =>
      JSON.stringify(
        importedIds.includes(matrix.id) ? item : pickRows(item, addedIds),
      );
    if (typed(change(matrix)) !== typed(matrix)) setUndoable(null);
  }

  function handleAddRow(kind, links) {
    const id = newId();
    editMatrix((item) => addRow(item, kind, id, { links, held }));
    setNewRowId(id);
  }

  // Goes to the field, or adds the row that is missing.
  function handleNextStep({ kind, links, fieldId }) {
    if (!fieldId) return handleAddRow(kind, links);
    editorRef.current.querySelector(`[data-field-id="${fieldId}"]`).focus();
  }

  // Returns a problem in words, or null.
  function handleAddSeveral(kind, text) {
    const {
      problem,
      matrix: after,
      ids,
    } = addSeveral(matrix, kind, text, newId, held);
    if (problem) return problem;
    editMatrix(() => after);
    const { one, many } = KINDS[kind];
    setUndoable({
      id: newId(),
      message: `Added ${ids.length} ${ids.length === 1 ? one : many}.`,
      matrixId: matrix.id,
      addedIds: ids,
    });
    return null;
  }

  function handleRowChange(id, part, text) {
    if (part !== 'reference') {
      return editMatrix((item) => updateRow(item, id, part, text));
    }
    const result = changeReference(matrix, id, text, held);
    if (result.problem) {
      return setDone({ id: newId(), message: result.problem });
    }
    setDone(null);
    editMatrix((item) => changeReference(item, id, text, held).matrix ?? item);
    if (held.length > 0) {
      const [row] = result.held;
      setUndoable(
        (toast) => toast && { ...toast, held: { ...toast.held, row } },
      );
    }
  }

  function handleDeleteRow(kind, id) {
    const rows = matrix[KINDS[kind].list];
    const index = rows.findIndex((row) => row.id === id);
    editMatrix((item) => deleteRows(item, [id]));
    setDone(null);
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      matrixId: matrix.id,
      held: { kind, row: rows[index], index },
    });
  }

  function handleDeleteMatrix() {
    const before = data;
    const { id } = matrix;
    // The pressed button is about to go. From here, Tab goes to Undo.
    toastRef.current.focus();
    work.update((current) => deleteMatrix(current, id));
    // With nothing left to replace, there is nothing to ask.
    if (data.matrices.length === 1) setAsk(null);
    clearFocusTargets();
    setDone(null);
    closeEditor();
    setUndoable({ id: newId(), message: 'Deleted.', matrixId: id, before });
  }

  function handleDuplicate() {
    const copy = copyMatrix(matrix, newId, now());
    work.update((current) => addMatrix(current, copy));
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

  function handleAddImported(matrices) {
    const before = data;
    const after = addImported(before, matrices, newId, now());
    work.update(() => after);
    clearFocusTargets();
    openEditor();
    setUndoable({
      id: newId(),
      message:
        matrices.length === 1
          ? 'Added 1 matrix.'
          : `Added ${matrices.length} matrices.`,
      before,
      importedIds: after.matrices
        .slice(before.matrices.length)
        .map(({ id }) => id),
    });
  }

  // Undo of a paste or an import would now take away what the other tab saved. Undo of a
  // delete only ever adds, so it can stay.
  function handleLoadSaved() {
    work.loadSaved();
    setUndoable((toast) =>
      toast?.addedIds || toast?.importedIds ? null : toast,
    );
  }

  function handleUndo() {
    const { matrixId, held: deleted, addedIds, before, importedIds } = undoable;
    if (importedIds) {
      work.update((current) => undoImport(current, before, importedIds));
      clearFocusTargets();
      setUndoable(null);
      return closeEditor();
    }
    work.update((current) =>
      before
        ? restoreMatrix(current, before, matrixId)
        : selectMatrix(
            updateMatrix(
              current,
              matrixId,
              (item) =>
                deleted
                  ? restoreRow(item, deleted)
                  : deleteRows(item, addedIds),
              now(),
            ),
            matrixId,
          ),
    );
    clearFocusTargets();
    // Focus goes to the row that came back.
    setNewRowId(deleted?.row.id ?? null);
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
    if (data.matrices.length === 0) {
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
      {samples && <SampleNote items="matrices" own={HOME} />}
      {work.problem && (
        <SaveNotice
          toolId={TOOL_ID}
          items="matrices"
          work={{ ...work, loadSaved: handleLoadSaved }}
        />
      )}
      {ask?.backup && (
        <Notice
          key={ask.id}
          takeFocus
          message={restoreQuestion(
            data.matrices.length,
            ask.backup.matrices.length,
          )}
        >
          <Button variant="white" onClick={() => restore(ask.backup)}>
            Replace my matrices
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
      Import matrices
    </Button>
  );

  const agentInstructions = (
    <AgentInstructions
      skill={skill}
      task="trace requirements"
      item="a traceability matrix"
      guide={GUIDE}
      onCopied={() => setDone({ id: newId(), message: 'Copied.' })}
    />
  );

  // The back button on a phone closes the editor, and this with it.
  const importPanel = importing && editorOpen && (
    <ImportPanel
      item="matrix"
      items="matrices"
      pasteHint='Matrices in the "Copy as Markdown" layout. Each one starts with a heading, then a line for each requirement, story and test.'
      readFile={matricesFromCsv}
      readText={matricesFromText}
      onAdd={handleAddImported}
      onCancel={handleCancelImport}
    />
  );

  if (!matrix) {
    return (
      <>
        <Workspace
          title={TOOL_NAME}
          notice={notice}
          editor={
            importPanel || (
              <EmptyState
                heading="Show that everything asked for is built and tested"
                more={agentInstructions}
                text="List your requirements, stories and tests, and link them. See what is missing, and what nobody asked for."
              >
                <Button onClick={handleNew}>Start your first matrix</Button>
                {samples ? (
                  <Button variant="quiet" onClick={handleBringBack}>
                    Bring back the sample matrices
                  </Button>
                ) : (
                  <Button
                    variant="quiet"
                    to={SAMPLE}
                    onClick={() => window.scrollTo(0, 0)}
                  >
                    See it with sample matrices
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

  const next = nextStep(matrix);
  const { table } = trace(matrix);

  return (
    <>
      <Workspace
        title={TOOL_NAME}
        notice={notice}
        itemsLabel="Your matrices"
        backLabel="Back to your matrices"
        editorOpen={editorOpen}
        onBack={closeEditor}
        items={
          <ItemList
            heading="Your matrices"
            newLabel="New matrix"
            items={data.matrices.map((item) => {
              const status = matrixStatus(item);
              return {
                id: item.id,
                title: item.title,
                status,
                ready: status === STATUS.ready,
              };
            })}
            selectedId={matrix.id}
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
              footer={<CountBar counts={countLabels(matrix)} guide={GUIDE} />}
            >
              <div ref={editorRef} className={styles.editor}>
                <Fragment key={matrix.id}>
                  <div className={styles.top}>
                    <div className={styles.title}>
                      <TitleField
                        label="Matrix title"
                        autoFocus={matrix.id === createdId}
                        limit={TITLE_LIMIT}
                        title={matrix.title}
                        renamed={matrix.title !== UNTITLED}
                        onRename={(title) =>
                          editMatrix((item) => renameMatrix(item, title))
                        }
                      />
                    </div>
                    <div className={styles.actions}>
                      <Button
                        variant="quiet"
                        onClick={() => handleCopy(toMarkdown(matrix), 'matrix')}
                      >
                        Copy as Markdown
                      </Button>
                      <Button
                        variant="quiet"
                        onClick={() =>
                          handleDownload(
                            'traceability-matrix.csv',
                            toCsv(CSV_COLUMNS, csvRows(data)),
                            'text/csv;charset=utf-8',
                          )
                        }
                      >
                        Download CSV
                      </Button>
                    </div>
                  </div>
                  {Object.entries(KINDS).map(([kind, { list }]) => (
                    <RowList
                      key={kind}
                      kind={kind}
                      rows={matrix[list]}
                      newId={newRowId}
                      pasted={pasted[`${matrix.id} ${kind}`]}
                      onPaste={(text) => {
                        // Undo of an import would take the text with it.
                        if (undoable?.importedIds?.includes(matrix.id)) {
                          setUndoable(null);
                        }
                        setPasted((all) => ({
                          ...all,
                          [`${matrix.id} ${kind}`]: text,
                        }));
                      }}
                      onAdd={() => handleAddRow(kind)}
                      onAddSeveral={(text) => handleAddSeveral(kind, text)}
                      onChange={handleRowChange}
                      onDelete={(id) => handleDeleteRow(kind, id)}
                    />
                  ))}
                  {table.length > 0 && (
                    <MatrixTable table={table}>
                      <Button
                        variant="quiet"
                        onClick={() =>
                          handleCopy(toCopiedTable(matrix), 'table')
                        }
                      >
                        Copy table
                      </Button>
                    </MatrixTable>
                  )}
                  {next && (
                    <Callout
                      label="What is missing"
                      message={next.message}
                      action={next.action}
                      onAction={() => handleNextStep(next)}
                    />
                  )}
                </Fragment>
                <div className={styles.actions}>
                  <Button variant="quiet" onClick={handleDuplicate}>
                    Duplicate matrix
                  </Button>
                  <Button variant="quiet" once onClick={handleDeleteMatrix}>
                    Delete matrix
                  </Button>
                </div>
                {agentInstructions}
              </div>
            </Panel>
          )
        }
      />
      {toast}
    </>
  );
}
