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
  addMap,
  createMap,
  EMPTY,
  isSameWork,
  isSavedWork,
  renameMap,
  selectMap,
  STATUS,
  mapStatus,
  TITLE_LIMIT,
  UNTITLED,
  updateMap,
} from './logic.js';

const TOOL_ID = 'stakeholder-map';
const TOOL_NAME = 'Stakeholder map';
const now = () => new Date().toISOString();

export default function StakeholderMap() {
  const work = useSavedWork(TOOL_ID, {
    empty: EMPTY,
    isValid: isSavedWork,
    isSame: isSameWork,
  });
  const { data } = work;
  // Under 700px the editor covers the list, so the screen tracks which shows.
  const { editorOpen, openEditor, closeEditor } = useEditorScreen();
  // The map just made, so its title is ready to change.
  const [createdId, setCreatedId] = useState(null);

  const map =
    data.maps.find(({ id }) => id === data.selectedId) ?? data.maps[0];

  function clearFocusTargets() {
    setCreatedId(null);
  }

  function handleNew() {
    const created = createMap(newId(), now());
    work.update((current) => addMap(current, created));
    clearFocusTargets();
    setCreatedId(created.id);
    openEditor();
  }

  function handleSelect(id) {
    work.update((current) => selectMap(current, id));
    clearFocusTargets();
    openEditor();
  }

  function editMap(change) {
    work.update((current) => updateMap(current, map.id, change, now()));
  }

  if (!map) {
    return (
      <Workspace
        title={TOOL_NAME}
        editor={
          <EmptyState
            heading="Find out what people really think"
            text="Stakeholders are the people your work touches. Place them by influence and interest, and write down what you believe about them and how to check it."
          >
            <Button onClick={handleNew}>Start your first map</Button>
          </EmptyState>
        }
      />
    );
  }

  return (
    <Workspace
      title={TOOL_NAME}
      itemsLabel="Your maps"
      backLabel="Back to your maps"
      editorOpen={editorOpen}
      onBack={closeEditor}
      items={
        <ItemList
          heading="Your maps"
          newLabel="New map"
          items={data.maps.map((item) => {
            const status = mapStatus(item);
            return {
              id: item.id,
              title: item.title,
              status,
              ready: status === STATUS.ready,
            };
          })}
          selectedId={map.id}
          onSelect={handleSelect}
          onNew={handleNew}
        />
      }
      editor={
        <Panel>
          <div className={styles.editor}>
            <Fragment key={map.id}>
              <TitleField
                label="Map title"
                autoFocus={map.id === createdId}
                limit={TITLE_LIMIT}
                title={map.title}
                renamed={map.title !== UNTITLED}
                onRename={(title) => editMap((item) => renameMap(item, title))}
              />
            </Fragment>
          </div>
        </Panel>
      }
    />
  );
}
