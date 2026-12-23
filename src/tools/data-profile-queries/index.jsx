import { Fragment, useState } from 'react';
import Button from '../../components/Button.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ItemList from '../../components/ItemList.jsx';
import Panel from '../../components/Panel.jsx';
import TitleField from '../../components/TitleField.jsx';
import Workspace from '../../components/Workspace.jsx';
import { newId } from '../../lib/ids.js';
import { useEditorScreen } from '../../lib/useEditorScreen.js';
import { useSavedWork } from '../../lib/useSavedWork.js';
import styles from './index.module.css';
import {
  addTable,
  changeDatabase,
  changeName,
  createTable,
  EMPTY,
  isSameWork,
  isSavedWork,
  renameTable,
  selectTable,
  STATUS,
  tableStatus,
  TITLE_LIMIT,
  titleFollows,
  updateTable,
} from './logic.js';
import NameFields from './NameFields.jsx';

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

  const table =
    data.tables.find(({ id }) => id === data.selectedId) ?? data.tables[0];

  function clearFocusTargets() {
    setCreatedId(null);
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
            </Fragment>
          </div>
        </Panel>
      }
    />
  );
}
