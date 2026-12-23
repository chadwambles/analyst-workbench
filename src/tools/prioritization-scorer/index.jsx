import { Fragment, useCallback, useRef, useState } from 'react';
import Button from '../../components/Button.jsx';
import Callout from '../../components/Callout.jsx';
import CountBar from '../../components/CountBar.jsx';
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
  addOption,
  addRanking,
  changeMethod,
  changeMustReason,
  changeReachUnit,
  countLabels,
  createRanking,
  deleteOptions,
  EMPTY,
  isSameWork,
  isSavedWork,
  nextStep,
  OPTION_LIMIT,
  renameRanking,
  restoreOption,
  selectRanking,
  STATUS,
  pickOptions,
  rankingStatus,
  TITLE_LIMIT,
  UNTITLED,
  updateOption,
  updateRanking,
} from './logic.js';
import { isFilled } from './values.js';
import MethodFields from './MethodFields.jsx';
import OptionList from './OptionList.jsx';
import OrderTable from './OrderTable.jsx';
import { addSeveral } from './paste.js';

const TOOL_ID = 'prioritization-scorer';
const TOOL_NAME = 'Prioritization scorer';
const now = () => new Date().toISOString();

export default function PrioritizationScorer() {
  const work = useSavedWork(TOOL_ID, {
    empty: EMPTY,
    isValid: isSavedWork,
    isSame: isSameWork,
  });
  const { data } = work;
  // Under 700px the editor covers the list, so the screen tracks which shows.
  const { editorOpen, openEditor, closeEditor } = useEditorScreen();
  // The ranking just made, so its title is ready to change.
  const [createdId, setCreatedId] = useState(null);
  // R3. The method chosen last, for the next new ranking.
  const [lastMethod, setLastMethod] = useState(null);
  // The option just added, so its name is ready to type in.
  const [newOptionId, setNewOptionId] = useState(null);

  // The last delete or paste, while it can be undone:
  // { id, message, rankingId, held, addedIds }. held is a deleted option, as
  // { option, index }.
  const [undoable, setUndoable] = useState(null);
  const toastRef = useRef(null);
  const editorRef = useRef(null);
  const closeToast = useCallback((id) => {
    setUndoable((toast) => (toast?.id === id ? null : toast));
  }, []);
  // What is in the boxes for adding several options, by ranking. A box without
  // text here is closed.
  const [pasted, setPasted] = useState({});

  const ranking =
    data.rankings.find(({ id }) => id === data.selectedId) ?? data.rankings[0];

  // Work from another tab may no longer have the ranking of a deleted option.
  const canUndo =
    undoable && data.rankings.some(({ id }) => id === undoable.rankingId);

  function clearFocusTargets() {
    setCreatedId(null);
    setNewOptionId(null);
  }

  function handleNew() {
    const created = createRanking(
      newId(),
      now(),
      lastMethod ?? ranking?.method,
    );
    work.update((current) => addRanking(current, created));
    clearFocusTargets();
    setCreatedId(created.id);
    openEditor();
  }

  function handleSelect(id) {
    work.update((current) => selectRanking(current, id));
    clearFocusTargets();
    openEditor();
  }

  function editRanking(change) {
    work.update((current) => updateRanking(current, ranking.id, change, now()));
    // Taking a paste back would now lose what was just typed.
    const { addedIds } = undoable ?? {};
    if (!addedIds) return;
    const typed = (item) => JSON.stringify(pickOptions(item, addedIds));
    if (typed(change(ranking)) !== typed(ranking)) setUndoable(null);
  }

  function handleAddOption() {
    const id = newId();
    editRanking((item) => addOption(item, id));
    setNewOptionId(id);
    // There would be no room left for a deleted option to come back to.
    const isLast = ranking.options.length + 1 >= OPTION_LIMIT;
    if (isLast && undoable?.held) setUndoable(null);
  }

  // Goes to the field, or adds an option.
  function handleNextStep({ fieldId }) {
    if (!fieldId) return handleAddOption();
    editorRef.current.querySelector(`[data-field-id="${fieldId}"]`).focus();
  }

  // Returns a problem in words, or null.
  function handleAddSeveral(text) {
    const {
      problem,
      ranking: after,
      ids,
      message,
    } = addSeveral(ranking, text, newId);
    if (problem) return problem;
    editRanking(() => after);
    setUndoable({
      id: newId(),
      message,
      rankingId: ranking.id,
      addedIds: ids,
    });
    return null;
  }

  function handleDeleteOption(id) {
    const index = ranking.options.findIndex((option) => option.id === id);
    editRanking((item) => deleteOptions(item, [id]));
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      rankingId: ranking.id,
      held: { option: ranking.options[index], index },
    });
  }

  function handleUndo() {
    const { rankingId, held, addedIds } = undoable;
    const undo = (item) =>
      held ? restoreOption(item, held) : deleteOptions(item, addedIds);
    work.update((current) =>
      selectRanking(updateRanking(current, rankingId, undo, now()), rankingId),
    );
    clearFocusTargets();
    // Focus goes to the option that came back.
    setNewOptionId(held?.option.id ?? null);
    setUndoable(null);
    openEditor();
  }

  if (!ranking) {
    return (
      <Workspace
        title={TOOL_NAME}
        editor={
          <EmptyState
            heading="Put your options in order, and show why"
            text="List what you are choosing between and score it with RICE, WSJF or MoSCoW. Get a list in order, with the reason for every score."
          >
            <Button onClick={handleNew}>Start your first ranking</Button>
          </EmptyState>
        }
      />
    );
  }

  const next = nextStep(ranking);

  return (
    <>
      <Workspace
        title={TOOL_NAME}
        itemsLabel="Your rankings"
        backLabel="Back to your rankings"
        editorOpen={editorOpen}
        onBack={closeEditor}
        items={
          <ItemList
            heading="Your rankings"
            newLabel="New ranking"
            items={data.rankings.map((item) => {
              const status = rankingStatus(item);
              return {
                id: item.id,
                title: item.title,
                status,
                ready: status === STATUS.ready,
              };
            })}
            selectedId={ranking.id}
            onSelect={handleSelect}
            onNew={handleNew}
          />
        }
        editor={
          <Panel footer={<CountBar counts={countLabels(ranking)} />}>
            <div ref={editorRef} className={styles.editor}>
              <Fragment key={ranking.id}>
                <TitleField
                  label="Ranking title"
                  autoFocus={ranking.id === createdId}
                  limit={TITLE_LIMIT}
                  title={ranking.title}
                  renamed={ranking.title !== UNTITLED}
                  onRename={(title) =>
                    editRanking((item) => renameRanking(item, title))
                  }
                />
                <MethodFields
                  ranking={ranking}
                  onMethod={(method) => {
                    editRanking((item) => changeMethod(item, method));
                    setLastMethod(method);
                  }}
                  onReachUnit={(text) =>
                    editRanking((item) => changeReachUnit(item, text))
                  }
                  onMustReason={(text) =>
                    editRanking((item) => changeMustReason(item, text))
                  }
                />
                <OptionList
                  ranking={ranking}
                  newId={newOptionId}
                  pasted={pasted[ranking.id]}
                  onPaste={(text) =>
                    setPasted((all) => ({ ...all, [ranking.id]: text }))
                  }
                  onAdd={handleAddOption}
                  onAddSeveral={handleAddSeveral}
                  onChange={(id, part, value) =>
                    editRanking((item) => updateOption(item, id, part, value))
                  }
                  onDelete={handleDeleteOption}
                />
                {next && (
                  <Callout
                    label="What is missing"
                    message={next.message}
                    action={next.action}
                    onAction={() => handleNextStep(next)}
                  />
                )}
                {ranking.options.some(({ name }) => isFilled(name)) && (
                  <OrderTable ranking={ranking} />
                )}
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
