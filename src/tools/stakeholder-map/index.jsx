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
import styles from './index.module.css';
import {
  addPerson,
  addMap,
  createMap,
  deletePeople,
  EMPTY,
  isSameWork,
  isSavedWork,
  isFull,
  renameMap,
  restorePerson,
  selectMap,
  STATUS,
  pickPeople,
  mapStatus,
  TITLE_LIMIT,
  UNTITLED,
  updatePerson,
  updateMap,
} from './logic.js';
import PersonList from './PersonList.jsx';
import { addSeveral } from './paste.js';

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
  // The person just added, so its name is ready to type in.
  const [newPersonId, setNewPersonId] = useState(null);

  // The last delete or paste, while it can be undone:
  // { id, message, mapId, held, addedIds }. held is a deleted person, as
  // { person, index }.
  const [undoable, setUndoable] = useState(null);
  const toastRef = useRef(null);
  const closeToast = useCallback((id) => {
    setUndoable((toast) => (toast?.id === id ? null : toast));
  }, []);
  // What is in the boxes for adding several people, by map. A box without
  // text here is closed.
  const [pasted, setPasted] = useState({});

  const map =
    data.maps.find(({ id }) => id === data.selectedId) ?? data.maps[0];

  // Work from another tab may no longer have the map of a deleted person. A full
  // map has no room for a person to come back to.
  const changed = data.maps.find(({ id }) => id === undoable?.mapId);
  const canUndo = changed && !(undoable.held && isFull(changed));

  function clearFocusTargets() {
    setCreatedId(null);
    setNewPersonId(null);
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
    // Taking a paste back would now lose what was just typed.
    const { addedIds } = undoable ?? {};
    if (!addedIds) return;
    const typed = (item) => JSON.stringify(pickPeople(item, addedIds));
    if (typed(change(map)) !== typed(map)) setUndoable(null);
  }

  function handleAddPerson() {
    const id = newId();
    editMap((item) => addPerson(item, id));
    setNewPersonId(id);
  }

  // Returns a problem in words, or null.
  function handleAddSeveral(text) {
    const { problem, map: after, ids, message } = addSeveral(map, text, newId);
    if (problem) return problem;
    editMap(() => after);
    setUndoable({
      id: newId(),
      message,
      mapId: map.id,
      addedIds: ids,
    });
    return null;
  }

  function handleDeletePerson(id) {
    const index = map.people.findIndex((person) => person.id === id);
    editMap((item) => deletePeople(item, [id]));
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      mapId: map.id,
      held: { person: map.people[index], index },
    });
  }

  function handleUndo() {
    const { mapId, held, addedIds } = undoable;
    const undo = (item) =>
      held ? restorePerson(item, held) : deletePeople(item, addedIds);
    work.update((current) =>
      selectMap(updateMap(current, mapId, undo, now()), mapId),
    );
    clearFocusTargets();
    // Focus goes to the person that came back.
    setNewPersonId(held?.person.id ?? null);
    setUndoable(null);
    openEditor();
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
    <>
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
                  onRename={(title) =>
                    editMap((item) => renameMap(item, title))
                  }
                />
                <PersonList
                  map={map}
                  newId={newPersonId}
                  pasted={pasted[map.id]}
                  onPaste={(text) =>
                    setPasted((all) => ({ ...all, [map.id]: text }))
                  }
                  onAdd={handleAddPerson}
                  onAddSeveral={handleAddSeveral}
                  onChange={(id, part, value) =>
                    editMap((item) => updatePerson(item, id, part, value))
                  }
                  onDelete={handleDeletePerson}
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
