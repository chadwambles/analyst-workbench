import { Fragment, useCallback, useRef, useState } from 'react';
import Button from '../../components/Button.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ItemList from '../../components/ItemList.jsx';
import Panel from '../../components/Panel.jsx';
import TitleField from '../../components/TitleField.jsx';
import Toast from '../../components/Toast.jsx';
import Workspace from '../../components/Workspace.jsx';
import { newId } from '../../lib/ids.js';
import { useEditorScreen } from '../../lib/useEditorScreen.js';
import { useSavedWork } from '../../lib/useSavedWork.js';
import ColumnList from './ColumnList.jsx';
import styles from './index.module.css';
import {
  addColumn,
  addTable,
  changeDatabase,
  changeName,
  createTable,
  deleteColumns,
  EMPTY,
  isSameWork,
  isSavedWork,
  pickColumns,
  renameTable,
  restoreColumn,
  selectTable,
  STATUS,
  tableStatus,
  TITLE_LIMIT,
  titleFollows,
  updateColumn,
  updateTable,
} from './logic.js';
import NameFields from './NameFields.jsx';
import { addSeveral, undoSeveral } from './paste.js';

const TOOL_ID = 'data-profile-queries';
const TOOL_NAME = 'Data profile queries';
const now = () => new Date().toISOString();

export default function DataProfileQueries() {
  const work = useSavedWork(TOOL_ID, {
    empty: EMPTY,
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

  // The last delete or paste, while it can be undone:
  // { id, message, tableId, held, addedIds, before }. held is a deleted column,
  // as { column, index }. before is the name from before a paste that gave one.
  const [undoable, setUndoable] = useState(null);
  const toastRef = useRef(null);
  const closeToast = useCallback((id) => {
    setUndoable((toast) => (toast?.id === id ? null : toast));
  }, []);
  // What is in the boxes for adding several columns, by table. A box without
  // text here is closed.
  const [pasted, setPasted] = useState({});

  const table =
    data.tables.find(({ id }) => id === data.selectedId) ?? data.tables[0];

  // Work from another tab may no longer have the table of a deleted column.
  const canUndo =
    undoable && data.tables.some(({ id }) => id === undoable.tableId);

  function clearFocusTargets() {
    setCreatedId(null);
    setNewColumnId(null);
  }

  function handleNew() {
    const created = createTable(newId(), now(), table?.database);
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
    // Taking a paste back would now lose what was just typed.
    const { addedIds, before } = undoable ?? {};
    if (!addedIds) return;
    const typed = (item) =>
      JSON.stringify([
        pickColumns(item, addedIds),
        before && [item.name, item.title],
      ]);
    if (typed(change(table)) !== typed(table)) setUndoable(null);
  }

  function handleAddColumn() {
    const id = newId();
    editTable((item) => addColumn(item, id));
    setNewColumnId(id);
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

  function handleUndo() {
    const { tableId, held, addedIds, before } = undoable;
    const undo = (item) =>
      held ? restoreColumn(item, held) : undoSeveral(item, before, addedIds);
    work.update((current) =>
      selectTable(updateTable(current, tableId, undo, now()), tableId),
    );
    clearFocusTargets();
    // Focus goes to the column that came back.
    setNewColumnId(held?.column.id ?? null);
    setUndoable(null);
    openEditor();
  }

  if (!table) {
    return (
      <Workspace
        title={TOOL_NAME}
        editor={
          <EmptyState
            heading="Find out if your data can be trusted"
            text="List a table's columns and say what is allowed in each. Get SQL that shows what is in the table and counts what is wrong."
          >
            <Button onClick={handleNew}>Start your first table</Button>
          </EmptyState>
        }
      />
    );
  }

  return (
    <>
      <Workspace
        title={TOOL_NAME}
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
          />
        }
        editor={
          <Panel>
            <div className={styles.editor}>
              <Fragment key={table.id}>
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
                  onPaste={(text) =>
                    setPasted((all) => ({ ...all, [table.id]: text }))
                  }
                  onAdd={handleAddColumn}
                  onAddSeveral={handleAddSeveral}
                  onChange={(id, part, value) =>
                    editTable((item) => updateColumn(item, id, part, value))
                  }
                  onDelete={handleDeleteColumn}
                />
              </Fragment>
            </div>
          </Panel>
        }
      />
      <Toast
        ref={toastRef}
        toasts={
          canUndo
            ? [
                {
                  id: undoable.id,
                  message: undoable.message,
                  action: 'Undo',
                  onAction: handleUndo,
                },
              ]
            : []
        }
        onClose={closeToast}
      />
    </>
  );
}
