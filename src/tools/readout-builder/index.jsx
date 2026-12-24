import { Fragment, useCallback, useRef, useState } from 'react';
import Button from '../../components/Button.jsx';
import Callout from '../../components/Callout.jsx';
import CountBar from '../../components/CountBar.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ItemList from '../../components/ItemList.jsx';
import Notice from '../../components/Notice.jsx';
import Panel from '../../components/Panel.jsx';
import TitleField from '../../components/TitleField.jsx';
import Toast from '../../components/Toast.jsx';
import Workspace from '../../components/Workspace.jsx';
import { copyText } from '../../lib/export.js';
import { newId } from '../../lib/ids.js';
import { useEditorScreen } from '../../lib/useEditorScreen.js';
import { useSavedWork } from '../../lib/useSavedWork.js';
import FactList from './FactList.jsx';
import styles from './index.module.css';
import {
  addFact,
  addReadout,
  changePart,
  countLabels,
  createReadout,
  deleteFacts,
  EMPTY,
  isSameWork,
  isSavedWork,
  moveFact,
  nextStep,
  readoutStatus,
  renameReadout,
  selectReadout,
  STATUS,
  TITLE_LIMIT,
  UNTITLED,
  updateFact,
  updateReadout,
} from './logic.js';
import NeedFields from './NeedFields.jsx';
import { addSeveral } from './paste.js';
import ReasonFields from './ReasonFields.jsx';
import Versions from './Versions.jsx';

const TOOL_ID = 'readout-builder';
const TOOL_NAME = 'Readout builder';
const now = () => new Date().toISOString();

export default function ReadoutBuilder() {
  const work = useSavedWork(TOOL_ID, {
    empty: EMPTY,
    isValid: isSavedWork,
    isSame: isSameWork,
  });
  const { data } = work;
  // Under 700px the editor covers the list, so the screen tracks which shows.
  const { editorOpen, openEditor, closeEditor } = useEditorScreen();
  // The readout just made, so its title is ready to change.
  const [createdId, setCreatedId] = useState(null);
  // The fact just added, so its words are ready to type in.
  const [newFactId, setNewFactId] = useState(null);

  // The last paste, while it can be undone: { id, message, readoutId, addedIds }.
  const [undoable, setUndoable] = useState(null);
  const toastRef = useRef(null);
  const editorRef = useRef(null);
  // What just happened, with nothing to undo: { id, message }.
  const [done, setDone] = useState(null);
  const closeToast = useCallback((id) => {
    const keepOthers = (toast) => (toast?.id === id ? null : toast);
    setUndoable(keepOthers);
    setDone(keepOthers);
  }, []);
  // A copy that failed: { id, message }.
  const [ask, setAsk] = useState(null);
  // What is in the boxes for adding several facts, by readout. A box without text
  // here is closed.
  const [pasted, setPasted] = useState({});

  const readout =
    data.readouts.find(({ id }) => id === data.selectedId) ?? data.readouts[0];

  const changed = data.readouts.find(({ id }) => id === undoable?.readoutId);
  const canUndo = undoable && changed;

  function clearFocusTargets() {
    setCreatedId(null);
    setNewFactId(null);
  }

  function handleNew() {
    const created = createReadout(newId(), now());
    work.update((current) => addReadout(current, created));
    clearFocusTargets();
    setCreatedId(created.id);
    openEditor();
  }

  function handleSelect(id) {
    work.update((current) => selectReadout(current, id));
    clearFocusTargets();
    openEditor();
  }

  function editReadout(change) {
    work.update((current) => updateReadout(current, readout.id, change, now()));
    // Taking a paste back would now lose what was just typed or chosen.
    const { addedIds } = undoable ?? {};
    if (!addedIds) return;
    const chosen = (item) =>
      JSON.stringify(item.facts.filter(({ id }) => addedIds.includes(id)));
    if (chosen(change(readout)) !== chosen(readout)) setUndoable(null);
  }

  function handleAddFact() {
    const id = newId();
    editReadout((item) => addFact(item, id));
    setNewFactId(id);
  }

  // Goes to the field, or adds a fact.
  function handleNextStep({ fieldId, isTitle }) {
    if (isTitle) {
      const title = editorRef.current.querySelector('input');
      title.focus();
      // The first title is there to be typed over.
      return title.select();
    }
    if (!fieldId) return handleAddFact();
    editorRef.current.querySelector(`[data-field-id="${fieldId}"]`).focus();
  }

  function handleMoveFact(id, place) {
    editReadout((item) => moveFact(item, id, place));
    if (undoable?.addedIds?.includes(id)) setUndoable(null);
  }

  // Returns a problem in words, or null.
  function handleAddSeveral(text) {
    const result = addSeveral(readout, text, newId);
    if (result.problem) return result.problem;
    editReadout(() => result.readout);
    setUndoable({
      id: newId(),
      message: result.message,
      readoutId: readout.id,
      addedIds: result.ids,
    });
    return null;
  }

  function handleUndo() {
    const { readoutId, addedIds } = undoable;
    work.update((current) =>
      selectReadout(
        updateReadout(
          current,
          readoutId,
          (item) => deleteFacts(item, addedIds),
          now(),
        ),
        readoutId,
      ),
    );
    clearFocusTargets();
    setUndoable(null);
    openEditor();
  }

  const sayFailed = (message) => setAsk({ id: newId(), message });

  // what: in a sentence, such as "readout". message: what to say when it worked.
  async function handleCopy(text, what, message = 'Copied.') {
    const { status } = await copyText(text);
    if (status !== 'ok') {
      // The last copy is not the one that was asked for now.
      setDone(null);
      return sayFailed(
        `The ${what} could not be copied. Your browser blocked it.`,
      );
    }
    setAsk(null);
    setDone({ id: newId(), message });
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

  const notice = ask && (
    <>
      {ask && (
        <Notice key={ask.id} takeFocus message={ask.message}>
          <Button variant="white" onClick={() => setAsk(null)}>
            Close
          </Button>
        </Notice>
      )}
    </>
  );

  if (!readout) {
    return (
      <>
        <Workspace
          title={TOOL_NAME}
          notice={notice}
          editor={
            <EmptyState
              heading="Tell both the same story"
              text="A readout is a short update on your work. List the facts once, and get one version for your sponsor, who pays for the work or can stop it, and one for the team that does it."
            >
              <Button onClick={handleNew}>Start your first readout</Button>
            </EmptyState>
          }
        />
        {toast}
      </>
    );
  }

  const next = nextStep(readout);

  return (
    <>
      <Workspace
        title={TOOL_NAME}
        notice={notice}
        itemsLabel="Your readouts"
        backLabel="Back to your readouts"
        editorOpen={editorOpen}
        onBack={closeEditor}
        items={
          <ItemList
            heading="Your readouts"
            newLabel="New readout"
            items={data.readouts.map((item) => {
              const status = readoutStatus(item);
              return {
                id: item.id,
                title: item.title,
                status,
                ready: status === STATUS.ready,
              };
            })}
            selectedId={readout.id}
            onSelect={handleSelect}
            onNew={handleNew}
          />
        }
        editor={
          <Panel footer={<CountBar counts={countLabels(readout)} />}>
            <div ref={editorRef} className={styles.editor}>
              <Fragment key={readout.id}>
                <div className={styles.top}>
                  <div className={styles.title}>
                    <TitleField
                      label="Readout title"
                      autoFocus={readout.id === createdId}
                      limit={TITLE_LIMIT}
                      title={readout.title}
                      renamed={readout.title !== UNTITLED}
                      onRename={(title) =>
                        editReadout((item) => renameReadout(item, title))
                      }
                    />
                  </div>
                </div>
                {next && (
                  <Callout
                    label="What is missing"
                    message={next.message}
                    action={next.action}
                    onAction={() => handleNextStep(next)}
                  />
                )}
                <ReasonFields
                  readout={readout}
                  onChange={(part, value) =>
                    editReadout((item) => changePart(item, part, value))
                  }
                />
                <FactList
                  readout={readout}
                  newId={newFactId}
                  pasted={pasted[readout.id]}
                  onPaste={(text) => {
                    setPasted((all) => ({ ...all, [readout.id]: text }));
                  }}
                  onAdd={handleAddFact}
                  onAddSeveral={handleAddSeveral}
                  onChange={(id, part, value) =>
                    editReadout((item) => updateFact(item, id, part, value))
                  }
                  onMove={handleMoveFact}
                />
                <NeedFields
                  readout={readout}
                  onChange={(part, value) =>
                    editReadout((item) => changePart(item, part, value))
                  }
                />
                <Versions
                  readout={readout}
                  onCopy={(reader, text) =>
                    handleCopy(
                      text,
                      `version for the ${reader}`,
                      `Copied for the ${reader}.`,
                    )
                  }
                />
              </Fragment>
            </div>
          </Panel>
        }
      />
      {toast}
    </>
  );
}
