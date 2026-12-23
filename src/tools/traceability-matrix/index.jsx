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
  addMatrix,
  createMatrix,
  EMPTY,
  isSameWork,
  isSavedWork,
  matrixStatus,
  renameMatrix,
  selectMatrix,
  STATUS,
  TITLE_LIMIT,
  UNTITLED,
  updateMatrix,
} from './logic.js';

const TOOL_ID = 'traceability-matrix';
const TOOL_NAME = 'Traceability matrix';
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
  // The matrix just made, so its title is ready to change.
  const [createdId, setCreatedId] = useState(null);

  const matrix =
    data.matrices.find(({ id }) => id === data.selectedId) ?? data.matrices[0];

  function handleNew() {
    const created = createMatrix(newId(), now());
    work.update((current) => addMatrix(current, created));
    setCreatedId(created.id);
    openEditor();
  }

  function handleSelect(id) {
    work.update((current) => selectMatrix(current, id));
    setCreatedId(null);
    openEditor();
  }

  function editMatrix(change) {
    work.update((current) => updateMatrix(current, matrix.id, change, now()));
  }

  if (!matrix) {
    return (
      <Workspace
        title={TOOL_NAME}
        editor={
          <EmptyState
            heading="Show that everything asked for is built and tested"
            text="List your requirements, stories and tests, and link them. See what is missing, and what nobody asked for."
          >
            <Button onClick={handleNew}>Start your first matrix</Button>
          </EmptyState>
        }
      />
    );
  }

  return (
    <Workspace
      title={TOOL_NAME}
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
        />
      }
      editor={
        <Panel>
          <div className={styles.editor}>
            <Fragment key={matrix.id}>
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
            </Fragment>
          </div>
        </Panel>
      }
    />
  );
}
