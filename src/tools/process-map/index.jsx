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
import Diagram from './Diagram.jsx';
import { isFilled, NEXT } from './flow.js';
import styles from './index.module.css';
import {
  addMap,
  addStep,
  arrowsTo,
  asksForReason,
  changeReason,
  copyMap,
  countLabels,
  createMap,
  deleteMap,
  deleteSteps,
  EMPTY,
  isFull,
  isSameWork,
  isSavedWork,
  renameMap,
  selectMap,
  STATUS,
  mapStatus,
  moveStep,
  nextStep,
  restoreMap,
  restoreStep,
  TITLE_LIMIT,
  UNTITLED,
  updateMap,
  updateStep,
} from './logic.js';
import { addSeveral } from './paste.js';
import ReasonField from './ReasonField.jsx';
import StepList from './StepList.jsx';

const TOOL_ID = 'process-map';
const TOOL_NAME = 'Process map';
const now = () => new Date().toISOString();

export default function ProcessMap() {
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
  // The step just added, so its name is ready to type in.
  const [newStepId, setNewStepId] = useState(null);

  // R5. Who did the step before the visitor started typing in it: { id, who }. The
  // lanes would jump with every letter.
  const [typingWho, setTypingWho] = useState(null);

  // The last delete or paste, while it can be undone: { id, message, mapId, held,
  // addedIds, deletedFrom }. held is a deleted step, as { step, index, arrows }.
  // deletedFrom is the work from before a map was deleted.
  const [undoable, setUndoable] = useState(null);
  const toastRef = useRef(null);
  const editorRef = useRef(null);
  const closeToast = useCallback(
    (id) => setUndoable((toast) => (toast?.id === id ? null : toast)),
    [],
  );
  // What is in the boxes for adding several steps, by map. A box without text
  // here is closed.
  const [pasted, setPasted] = useState({});

  const map =
    data.maps.find(({ id }) => id === data.selectedId) ?? data.maps[0];

  // Work from another tab may no longer have the map of a deleted step, or may
  // still have what was deleted. A full map has no room for a step to come back to.
  const changed = data.maps.find(({ id }) => id === undoable?.mapId);
  function canStillUndo({ held, deletedFrom }) {
    if (deletedFrom) return !changed;
    if (!changed || !held) return changed;
    return (
      !isFull(changed) && !changed.steps.some(({ id }) => id === held.step.id)
    );
  }
  const canUndo = undoable && canStillUndo(undoable);

  function clearFocusTargets() {
    setCreatedId(null);
    setNewStepId(null);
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
    // Taking a paste back would now lose what was just typed or chosen.
    const { addedIds } = undoable ?? {};
    if (!addedIds) return;
    const chosen = (item) =>
      JSON.stringify([
        item.steps.filter(({ id }) => addedIds.includes(id)),
        arrowsTo(item, addedIds),
      ]);
    if (chosen(change(map)) !== chosen(map)) setUndoable(null);
  }

  function handleAddStep() {
    const id = newId();
    editMap((item) => addStep(item, id));
    setNewStepId(id);
  }

  // Goes to the field, or adds a step.
  function handleNextStep({ fieldId }) {
    if (!fieldId) return handleAddStep();
    editorRef.current.querySelector(`[data-field-id="${fieldId}"]`).focus();
  }

  function handleChangeStep(id, part, value) {
    // An arrow that is chosen again is not one to bring back.
    setUndoable((toast) =>
      toast?.held
        ? {
            ...toast,
            held: {
              ...toast.held,
              arrows: toast.held.arrows.filter(
                (arrow) => arrow.id !== id || arrow.part !== part,
              ),
            },
          }
        : toast,
    );
    editMap((item) => updateStep(item, id, part, value));
    // Now it goes to a pasted step, without its id.
    const below = map.steps[map.steps.findIndex((one) => one.id === id) + 1];
    if (value === NEXT && undoable?.addedIds?.includes(below?.id)) {
      setUndoable(null);
    }
  }

  function handleMoveStep(id, place) {
    editMap((item) => moveStep(item, id, place));
    if (undoable?.addedIds?.includes(id)) setUndoable(null);
  }

  // Returns a problem in words, or null.
  function handleAddSeveral(text) {
    const { problem, map: after, ids, message } = addSeveral(map, text, newId);
    if (problem) return problem;
    editMap(() => after);
    setUndoable({ id: newId(), message, mapId: map.id, addedIds: ids });
    return null;
  }

  function handleDeleteStep(id) {
    const index = map.steps.findIndex((step) => step.id === id);
    editMap((item) => deleteSteps(item, [id]));
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      mapId: map.id,
      held: { step: map.steps[index], index, arrows: arrowsTo(map, [id]) },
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

  // Undo of a paste would now take away what the other tab saved. Undo of a delete
  // only ever adds, so it can stay.
  function handleLoadSaved() {
    work.loadSaved();
    setUndoable((toast) => (toast?.addedIds ? null : toast));
  }

  function handleUndo() {
    const { mapId, held, addedIds, deletedFrom } = undoable;
    const undo = (item) =>
      held ? restoreStep(item, held) : deleteSteps(item, addedIds);
    work.update((current) =>
      deletedFrom
        ? restoreMap(current, deletedFrom, mapId)
        : selectMap(updateMap(current, mapId, undo, now()), mapId),
    );
    clearFocusTargets();
    // Focus goes to the step that came back.
    setNewStepId(held?.step.id ?? null);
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
              heading="Show how the work really gets done"
              text="List the steps and who does them, and the diagram draws itself. The tool asks what happens when the answer is no."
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
  const drawnSteps = map.steps.map((step) =>
    step.id === typingWho?.id ? { ...step, who: typingWho.who } : step,
  );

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
                <StepList
                  map={map}
                  newId={newStepId}
                  pasted={pasted[map.id]}
                  onPaste={(text) =>
                    setPasted((all) => ({ ...all, [map.id]: text }))
                  }
                  onAdd={handleAddStep}
                  onAddSeveral={handleAddSeveral}
                  onChange={handleChangeStep}
                  onMove={handleMoveStep}
                  onTypeWho={setTypingWho}
                  onDelete={handleDeleteStep}
                />
                {next && (
                  <Callout
                    label="What is missing"
                    message={next.message}
                    action={next.action}
                    onAction={() => handleNextStep(next)}
                  />
                )}
                {map.steps.some(({ name }) => isFilled(name)) && (
                  <Diagram title={map.title} steps={drawnSteps} />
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
