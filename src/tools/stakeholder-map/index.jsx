import { Fragment, useCallback, useRef, useState } from 'react';
import Button from '../../components/Button.jsx';
import Callout from '../../components/Callout.jsx';
import CountBar from '../../components/CountBar.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ItemList from '../../components/ItemList.jsx';
import Panel from '../../components/Panel.jsx';
import SaveNotice from '../../components/SaveNotice.jsx';
import TitleField from '../../components/TitleField.jsx';
import Toast from '../../components/Toast.jsx';
import Workspace from '../../components/Workspace.jsx';
import { newId } from '../../lib/ids.js';
import { useEditorScreen } from '../../lib/useEditorScreen.js';
import { useSavedWork } from '../../lib/useSavedWork.js';
import styles from './index.module.css';
import {
  addPerson,
  asksForReason,
  canRestoreResult,
  changeReason,
  clearResult,
  countLabels,
  addMap,
  copyMap,
  createMap,
  deleteMap,
  deletePeople,
  EMPTY,
  isSameWork,
  isSavedWork,
  labelOf,
  isFull,
  nextStep,
  renameMap,
  restoreMap,
  restorePerson,
  restoreResult,
  selectMap,
  STATUS,
  pickPeople,
  mapStatus,
  TITLE_LIMIT,
  UNTITLED,
  updatePerson,
  updateMap,
} from './logic.js';
import OldResults from './OldResults.jsx';
import PeopleGrid from './PeopleGrid.jsx';
import PersonList from './PersonList.jsx';
import ReasonField from './ReasonField.jsx';
import { isFilled } from './values.js';
import { addSeveral } from './paste.js';

const TOOL_ID = 'stakeholder-map';
const TOOL_NAME = 'Stakeholder map';
const isSameText = (a, b) => a.trim() === b.trim();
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

  // The last delete, paste or cleared result, while it can be undone:
  // { id, message, mapId, held, addedIds, cleared, deletedFrom }. held is a deleted
  // person, as { person, index }. cleared is { id, result, found }. deletedFrom is
  // the work from before a map was deleted.
  const [undoable, setUndoable] = useState(null);
  const toastRef = useRef(null);
  const editorRef = useRef(null);
  const closeToast = useCallback((id) => {
    setUndoable((toast) => (toast?.id === id ? null : toast));
  }, []);
  // What is in the boxes for adding several people, by map. A box without
  // text here is closed.
  const [pasted, setPasted] = useState({});
  // R3. Beliefs that changed after they had a result, by person:
  // { before, hasLeft }. before is the belief that the result is about, and
  // hasLeft is whether the visitor has left the field since.
  const [oldBeliefs, setOldBeliefs] = useState({});

  const map =
    data.maps.find(({ id }) => id === data.selectedId) ?? data.maps[0];

  // Work from another tab may no longer have the map of a deleted person, or may
  // still have a deleted map. A full map has no room for a person to come back to.
  const changed = data.maps.find(({ id }) => id === undoable?.mapId);
  function canStillUndo({ held, cleared, deletedFrom }) {
    if (deletedFrom) return !changed;
    if (!changed || (held && isFull(changed))) return false;
    return !cleared || canRestoreResult(changed, cleared);
  }
  const canUndo = undoable && canStillUndo(undoable);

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

  const focusField = (fieldId) =>
    editorRef.current.querySelector(`[data-field-id="${fieldId}"]`).focus();

  function handleAddPerson() {
    const id = newId();
    editMap((item) => addPerson(item, id));
    setNewPersonId(id);
  }

  // Goes to the field, or adds a person.
  function handleNextStep({ fieldId }) {
    if (!fieldId) return handleAddPerson();
    focusField(fieldId);
  }

  function handleChangePerson(id, part, value) {
    const person = map.people.find((one) => one.id === id);
    const { belief, result } = person;
    if (part === 'belief' && result && isFilled(belief)) {
      setOldBeliefs((all) => {
        const before = all[id]?.before ?? belief;
        // While the question shows, it stays. Otherwise it waits until the
        // visitor leaves the field.
        const isShown = all[id]?.hasLeft && !isSameText(belief, before);
        return { ...all, [id]: { before, hasLeft: isShown } };
      });
    }
    if (part === 'result') forgetOldBelief(id);
    // A cleared result can't come back over a newer one.
    const isNewer = part === 'result' || part === 'found';
    if (isNewer && undoable?.cleared?.id === id) setUndoable(null);
    editMap((item) => updatePerson(item, id, part, value));
  }

  const handleLeaveBelief = (id) =>
    setOldBeliefs((all) =>
      all[id] ? { ...all, [id]: { ...all[id], hasLeft: true } } : all,
    );

  const forgetOldBelief = (id) =>
    setOldBeliefs((all) => ({ ...all, [id]: undefined }));

  // The pressed button is about to go, so focus moves to the result.
  function handleKeepResult(id) {
    focusField(`${id}-result`);
    forgetOldBelief(id);
  }

  function handleClearResult(id) {
    const { result, found } = map.people.find((one) => one.id === id);
    focusField(`${id}-result`);
    editMap((item) => clearResult(item, id));
    setUndoable({
      id: newId(),
      message: 'Cleared.',
      mapId: map.id,
      cleared: { id, result, found },
    });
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

  function handleDeleteMap() {
    const { id } = map;
    // The pressed button is about to go. From here, Tab goes to Undo.
    toastRef.current.focus();
    work.update((current) => deleteMap(current, id));
    clearFocusTargets();
    closeEditor();
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      mapId: id,
      deletedFrom: data,
    });
  }

  function handleDuplicate() {
    const copy = copyMap(map, newId, now());
    work.update((current) => addMap(current, copy));
    clearFocusTargets();
    setCreatedId(copy.id);
    openEditor();
  }

  // Undo of a paste would now take away what the other tab saved. Undo of a
  // delete only ever adds, so it can stay. The results may be new ones.
  function handleLoadSaved() {
    work.loadSaved();
    setOldBeliefs({});
    setUndoable((toast) => (toast?.addedIds || toast?.cleared ? null : toast));
  }

  function handleUndo() {
    const { mapId, held, addedIds, cleared, deletedFrom } = undoable;
    const undo = (item) => {
      if (cleared) return restoreResult(item, cleared);
      return held ? restorePerson(item, held) : deletePeople(item, addedIds);
    };
    work.update((current) =>
      deletedFrom
        ? restoreMap(current, deletedFrom, mapId)
        : selectMap(updateMap(current, mapId, undo, now()), mapId),
    );
    clearFocusTargets();
    // Focus goes to the person that came back.
    setNewPersonId(held?.person.id ?? null);
    setUndoable(null);
    openEditor();
  }

  const toast = (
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
  );

  const notice = work.problem && (
    <SaveNotice
      toolId={TOOL_ID}
      items="maps"
      work={{ ...work, loadSaved: handleLoadSaved }}
    />
  );

  if (!map) {
    return (
      <>
        <Workspace
          title={TOOL_NAME}
          notice={notice}
          editor={
            <EmptyState
              heading="Find out what people really think"
              text="Stakeholders are the people your work touches. Place them by influence and interest, and write down what you believe about them and how to check it."
            >
              <Button onClick={handleNew}>Start your first map</Button>
            </EmptyState>
          }
        />
        {toast}
      </>
    );
  }

  const next = nextStep(map);
  const withOldResult = map.people
    .map((person, index) => ({ ...person, label: labelOf(person, index) }))
    .filter(({ id, result, belief }) => {
      const { before, hasLeft } = oldBeliefs[id] ?? {};
      return hasLeft && result && !isSameText(belief, before);
    });

  return (
    <>
      <Workspace
        title={TOOL_NAME}
        notice={notice}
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
          <Panel footer={<CountBar counts={countLabels(map)} />}>
            <div ref={editorRef} className={styles.editor}>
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
                {asksForReason(map) && (
                  <ReasonField
                    map={map}
                    onChange={(text) =>
                      editMap((item) => changeReason(item, text))
                    }
                  />
                )}
                <PersonList
                  map={map}
                  newId={newPersonId}
                  pasted={pasted[map.id]}
                  onPaste={(text) =>
                    setPasted((all) => ({ ...all, [map.id]: text }))
                  }
                  onAdd={handleAddPerson}
                  onAddSeveral={handleAddSeveral}
                  onChange={handleChangePerson}
                  onLeaveBelief={handleLeaveBelief}
                  onDelete={handleDeletePerson}
                />
                <OldResults
                  people={withOldResult}
                  onClear={handleClearResult}
                  onKeep={handleKeepResult}
                />
                {next && (
                  <Callout
                    label="What is missing"
                    message={next.message}
                    action={next.action}
                    onAction={() => handleNextStep(next)}
                  />
                )}
                {map.people.some(({ name }) => isFilled(name)) && (
                  <PeopleGrid map={map} />
                )}
              </Fragment>
              <div className={styles.actions}>
                <Button variant="quiet" onClick={handleDuplicate}>
                  Duplicate map
                </Button>
                <Button variant="quiet" onClick={handleDeleteMap}>
                  Delete map
                </Button>
              </div>
            </div>
          </Panel>
        }
      />
      {toast}
    </>
  );
}
