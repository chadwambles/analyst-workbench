import { Fragment, useCallback, useRef, useState } from 'react';
import AgentInstructions from '../../components/AgentInstructions.jsx';
import Button from '../../components/Button.jsx';
import Callout from '../../components/Callout.jsx';
import CodeBox from '../../components/CodeBox.jsx';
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
import CheckList from './CheckList.jsx';
import ColumnList from './ColumnList.jsx';
import {
  backupName,
  csvRows,
  readBackup,
  restoreQuestion,
  sqlFileName,
  toBackup,
  toMarkdown,
  toSqlFile,
} from './exports.js';
import { tablesFromCsv, tablesFromText } from './import.js';
import styles from './index.module.css';
import skill from './SKILL.md?raw';
import {
  addColumn,
  addImported,
  addTable,
  canWriteSql,
  changeDatabase,
  changeName,
  copyTable,
  countLabels,
  createTable,
  CSV_COLUMNS,
  deleteColumns,
  deleteTable,
  EMPTY,
  isSameWork,
  isSavedWork,
  listChecks,
  nextStep,
  pickColumns,
  renameTable,
  restoreColumn,
  restoreTable,
  selectTable,
  STATUS,
  tableStatus,
  TITLE_LIMIT,
  titleFollows,
  undoImport,
  updateColumn,
  updateTable,
} from './logic.js';
import NameFields from './NameFields.jsx';
import { addSeveral, undoSeveral } from './paste.js';
import { checksQuery, profileQuery, rowsQuery } from './sql.js';

const TOOL_ID = 'data-profile-queries';
const TOOL_NAME = 'Data profile queries';
const HOME = '/tools/data-profile-queries';
const GUIDE = `${HOME}/guide`;
const SAMPLE = `${HOME}/sample`;
const now = () => new Date().toISOString();

// saveAs and samples are only for the page with sample tables.
export default function DataProfileQueries({ saveAs = TOOL_ID, samples }) {
  const work = useSavedWork(saveAs, {
    empty: samples ?? EMPTY,
    isValid: isSavedWork,
    isSame: isSameWork,
  });
  const { data } = work;
  // Under 700px the editor covers the list, so the screen tracks which shows.
  const { editorOpen, openEditor, closeEditor } = useEditorScreen();
  // The table just made, so its title is ready to change.
  const [createdId, setCreatedId] = useState(null);
  // The column just added, so its name is ready to type in.
  const [newColumnId, setNewColumnId] = useState(null);
  // Whether the import panel is where the editor goes.
  const [importing, setImporting] = useState(false);
  // R3. The database used last, for when the last table is deleted.
  const [lastDatabase, setLastDatabase] = useState(undefined);

  // The last delete, paste or import, while it can be undone:
  // { id, message, tableId, held, addedIds, before, deletedFrom,
  // importedInto, importedIds }. held is a
  // deleted column, as { column, index }. before is the name from before a paste
  // that gave one. deletedFrom is the work from before a table was deleted, and
  // importedInto from before an import.
  const [undoable, setUndoable] = useState(null);
  const toastRef = useRef(null);
  // What just happened, with nothing to undo: { id, message }.
  const [done, setDone] = useState(null);
  const closeToast = useCallback((id) => {
    const keepOthers = (toast) => (toast?.id === id ? null : toast);
    setUndoable(keepOthers);
    setDone(keepOthers);
  }, []);
  // An export that failed, or a backup to ask about: { id, message, backup }.
  const [ask, setAsk] = useState(null);
  const editorRef = useRef(null);
  // What is in the boxes for adding several columns, by table. A box without
  // text here is closed.
  const [pasted, setPasted] = useState({});

  const table =
    data.tables.find(({ id }) => id === data.selectedId) ?? data.tables[0];

  // Work from another tab may no longer have the table of a deleted column, or
  // may still have a deleted table.
  const canUndo =
    undoable &&
    (undoable.importedIds ||
      data.tables.some(({ id }) => id === undoable.tableId) ===
        !undoable.deletedFrom);

  function clearFocusTargets() {
    setCreatedId(null);
    setNewColumnId(null);
    setImporting(false);
  }

  function handleNew() {
    const created = createTable(
      newId(),
      now(),
      table?.database ?? lastDatabase,
    );
    work.update((current) => addTable(current, created));
    clearFocusTargets();
    setCreatedId(created.id);
    openEditor();
  }

  function handleSelect(id) {
    work.update((current) => selectTable(current, id));
    clearFocusTargets();
    openEditor();
  }

  function editTable(change) {
    work.update((current) => updateTable(current, table.id, change, now()));
    // Taking a paste or an import back would now lose what was just typed.
    const { addedIds, before, importedIds } = undoable ?? {};
    if (!addedIds && !importedIds?.includes(table.id)) return;
    const typed = (item) =>
      JSON.stringify(
        importedIds
          ? item
          : [pickColumns(item, addedIds), before && [item.name, item.title]],
      );
    if (typed(change(table)) !== typed(table)) setUndoable(null);
  }

  function handleAddColumn() {
    const id = newId();
    editTable((item) => addColumn(item, id));
    setNewColumnId(id);
  }

  // Goes to the field, or adds the first column.
  function handleNextStep({ fieldId }) {
    if (!fieldId) return handleAddColumn();
    editorRef.current.querySelector(`[data-field-id="${fieldId}"]`).focus();
  }

  // Returns a problem in words, or null.
  function handleAddSeveral(text) {
    const {
      problem,
      table: after,
      ids,
      message,
      before,
    } = addSeveral(table, text, newId);
    if (problem) return problem;
    editTable(() => after);
    setUndoable({
      id: newId(),
      message,
      tableId: table.id,
      addedIds: ids,
      before,
    });
    return null;
  }

  function handleDeleteColumn(id) {
    const index = table.columns.findIndex((column) => column.id === id);
    editTable((item) => deleteColumns(item, [id]));
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      tableId: table.id,
      held: { column: table.columns[index], index },
    });
  }

  function handleDeleteTable() {
    const { id } = table;
    // The pressed button is about to go. From here, Tab goes to Undo.
    toastRef.current.focus();
    work.update((current) => deleteTable(current, id));
    // With nothing left to replace, there is nothing to ask.
    if (data.tables.length === 1) setAsk(null);
    setLastDatabase(table.database);
    clearFocusTargets();
    setDone(null);
    closeEditor();
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      tableId: id,
      deletedFrom: data,
    });
  }

  function handleDuplicate() {
    const copy = copyTable(table, newId, now());
    work.update((current) => addTable(current, copy));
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

  function handleAddImported(tables) {
    const after = addImported(data, tables, newId, now());
    work.update(() => after);
    clearFocusTargets();
    openEditor();
    setUndoable({
      id: newId(),
      message:
        tables.length === 1
          ? 'Added 1 table.'
          : `Added ${tables.length} tables.`,
      importedInto: data,
      importedIds: after.tables.slice(data.tables.length).map(({ id }) => id),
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
    const { tableId, held, addedIds, before, deletedFrom } = undoable;
    const undo = (item) =>
      held ? restoreColumn(item, held) : undoSeveral(item, before, addedIds);
    work.update((current) =>
      deletedFrom
        ? restoreTable(current, deletedFrom, tableId)
        : selectTable(updateTable(current, tableId, undo, now()), tableId),
    );
    clearFocusTargets();
    // Focus goes to the column that came back.
    setNewColumnId(held?.column.id ?? null);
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
    if (data.tables.length === 0) {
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
      {samples && <SampleNote items="tables" own={HOME} />}
      {work.problem && (
        <SaveNotice
          toolId={TOOL_ID}
          items="tables"
          work={{ ...work, loadSaved: handleLoadSaved }}
        />
      )}
      {ask?.backup && (
        <Notice
          key={ask.id}
          takeFocus
          message={restoreQuestion(
            data.tables.length,
            ask.backup.tables.length,
          )}
        >
          <Button variant="white" onClick={() => restore(ask.backup)}>
            Replace my tables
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
      Import tables
    </Button>
  );

  const instructions = (
    <AgentInstructions
      skill={skill}
      task="plan data checks"
      item="data checks"
      guide={GUIDE}
      onCopied={() => setDone({ id: newId(), message: 'Copied.' })}
    />
  );

  // The back button on a phone closes the editor, and this with it.
  const importPanel = importing && editorOpen && (
    <ImportPanel
      item="table"
      items="tables"
      pasteHint='Tables in the "Copy as Markdown" layout. Each one starts with a heading, then its name and database, then a line for each column.'
      readFile={tablesFromCsv}
      readText={tablesFromText}
      onAdd={handleAddImported}
      onCancel={handleCancelImport}
    />
  );

  if (!table) {
    return (
      <>
        <Workspace
          title={TOOL_NAME}
          notice={notice}
          editor={
            importPanel || (
              <EmptyState
                heading="Find out if your data can be trusted"
                more={instructions}
                text="List a table's columns and say what is allowed in each. Get SQL that shows what is in the table and counts what is wrong."
              >
                <Button onClick={handleNew}>Start your first table</Button>
                {samples ? (
                  <Button variant="quiet" onClick={handleBringBack}>
                    Bring back the sample tables
                  </Button>
                ) : (
                  <Button
                    variant="quiet"
                    to={SAMPLE}
                    onClick={() => window.scrollTo(0, 0)}
                  >
                    See it with sample tables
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

  const next = nextStep(table);
  const isWritable = canWriteSql(table);
  const profile = profileQuery(table);
  const checks = checksQuery(table);

  return (
    <>
      <Workspace
        title={TOOL_NAME}
        notice={notice}
        itemsLabel="Your tables"
        backLabel="Back to your tables"
        editorOpen={editorOpen}
        onBack={closeEditor}
        items={
          <ItemList
            heading="Your tables"
            newLabel="New table"
            items={data.tables.map((item) => {
              const status = tableStatus(item);
              return {
                id: item.id,
                title: item.title,
                status,
                ready: status === STATUS.ready,
              };
            })}
            selectedId={table.id}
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
              footer={<CountBar counts={countLabels(table)} guide={GUIDE} />}
            >
              <div ref={editorRef} className={styles.editor}>
                <Fragment key={table.id}>
                  <div className={styles.top}>
                    <div className={styles.title}>
                      <TitleField
                        label="Table title"
                        autoFocus={table.id === createdId}
                        limit={TITLE_LIMIT}
                        title={table.title}
                        renamed={!titleFollows(table)}
                        onRename={(title) =>
                          editTable((item) => renameTable(item, title))
                        }
                      />
                    </div>
                    <div className={styles.actions}>
                      <Button
                        variant="quiet"
                        onClick={() => handleCopy(toMarkdown(table), 'table')}
                      >
                        Copy as Markdown
                      </Button>
                      <Button
                        variant="quiet"
                        onClick={() =>
                          handleDownload(
                            'data-profile-queries.csv',
                            toCsv(CSV_COLUMNS, csvRows(data)),
                            'text/csv;charset=utf-8',
                          )
                        }
                      >
                        Download CSV
                      </Button>
                    </div>
                  </div>
                  <NameFields
                    table={table}
                    onRename={(name, follows) =>
                      editTable((item) => changeName(item, name, follows))
                    }
                    onDatabase={(database) =>
                      editTable((item) => changeDatabase(item, database))
                    }
                  />
                  <ColumnList
                    table={table}
                    newId={newColumnId}
                    pasted={pasted[table.id]}
                    onPaste={(text) => {
                      // Undo of an import would take the text with it.
                      if (undoable?.importedIds?.includes(table.id)) {
                        setUndoable(null);
                      }
                      setPasted((all) => ({ ...all, [table.id]: text }));
                    }}
                    onAdd={handleAddColumn}
                    onAddSeveral={handleAddSeveral}
                    onChange={(id, part, value) =>
                      editTable((item) => updateColumn(item, id, part, value))
                    }
                    onDelete={handleDeleteColumn}
                  />
                  {next && (
                    <Callout
                      label="What is missing"
                      message={next.message}
                      action={next.action}
                      onAction={() => handleNextStep(next)}
                    />
                  )}
                  {isWritable && (
                    <CheckList
                      checks={listChecks(table)}
                      onCopy={(check) =>
                        handleCopy(rowsQuery(table, check), 'query')
                      }
                    />
                  )}
                  <section className={styles.queries} aria-label="SQL">
                    <div>
                      <h2 className={styles.heading}>SQL</h2>
                      <p className={styles.hint}>
                        {isWritable
                          ? 'Copy it and run it yourself. This site never connects to your database.'
                          : 'The SQL shows here once the table has its name in the database, and a column with a name.'}
                      </p>
                    </div>
                    <CodeBox
                      heading="See what is in the table"
                      about="One row for each column."
                      action="Copy overview query"
                      text={profile}
                      onCopy={() => handleCopy(profile, 'query')}
                    />
                    <CodeBox
                      heading="Count what is wrong"
                      about="One row for each check. A check passes when wrong_rows is 0."
                      action="Copy checks query"
                      text={checks}
                      onCopy={() => handleCopy(checks, 'query')}
                    />
                    <div className={styles.actions}>
                      <Button
                        variant="quiet"
                        disabled={!isWritable}
                        onClick={() =>
                          handleDownload(
                            sqlFileName(table.title),
                            toSqlFile(table),
                            'application/sql;charset=utf-8',
                          )
                        }
                      >
                        Download SQL
                      </Button>
                    </div>
                  </section>
                </Fragment>
                <div className={styles.actions}>
                  <Button variant="quiet" onClick={handleDuplicate}>
                    Duplicate table
                  </Button>
                  <Button variant="quiet" once onClick={handleDeleteTable}>
                    Delete table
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
