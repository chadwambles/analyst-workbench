import { Fragment, useCallback, useRef, useState } from 'react';
import Button from '../../components/Button.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ItemList from '../../components/ItemList.jsx';
import Panel from '../../components/Panel.jsx';
import SentenceBuilder from '../../components/SentenceBuilder.jsx';
import TitleField from '../../components/TitleField.jsx';
import Toast from '../../components/Toast.jsx';
import Workspace from '../../components/Workspace.jsx';
import { newId } from '../../lib/ids.js';
import { useEditorScreen } from '../../lib/useEditorScreen.js';
import CaseList from './CaseList.jsx';
import DraftSection from './DraftSection.jsx';
import styles from './index.module.css';
import {
  addSet,
  createSet,
  draftCases,
  draftMessage,
  EMPTY,
  hasLimit,
  isLimitPart,
  outdatedCases,
  removeLimit,
  renameSet,
  restoreLimit,
  RULE_LIMIT,
  selectSet,
  setRule,
  setStatus,
  STATUS,
  TITLE_LIMIT,
  undoDraft,
  updateSet,
} from './logic.js';

const TOOL_NAME = 'Test case generator';
const now = () => new Date().toISOString();

// samples is only for the page with sample test sets.
export default function TestCaseGenerator({ samples }) {
  // Saving comes in step 4.6. Until then a refresh starts over.
  const [data, setData] = useState(samples ?? EMPTY);
  // Under 700px the editor covers the list, so the screen tracks which shows.
  const { editorOpen, openEditor, closeEditor } = useEditorScreen();
  // The set just made, so its rule is ready to type in.
  const [createdId, setCreatedId] = useState(null);

  // The last draft or removed limit, while it can be undone:
  // { id, setId, message, undo, isDraft, isLimit }.
  const [undoable, setUndoable] = useState(null);
  // What just happened, with nothing to undo: { id, message }.
  const [done, setDone] = useState(null);
  // For each set, the cases that may not fit its new limit, as they were.
  // An edited case is a new object, so it is no longer one of these.
  const [outdated, setOutdated] = useState({});
  const toastRef = useRef(null);
  const closeToast = useCallback((id) => {
    const keepOthers = (toast) => (toast?.id === id ? null : toast);
    setUndoable(keepOthers);
    setDone(keepOthers);
  }, []);

  const set =
    data.sets.find(({ id }) => id === data.selectedId) ?? data.sets[0];

  function handleNew() {
    const created = createSet(newId(), now());
    setData((current) => addSet(current, created));
    setCreatedId(created.id);
    openEditor();
  }

  function handleSelect(id) {
    setData((current) => selectSet(current, id));
    setCreatedId(null);
    openEditor();
  }

  const editSet = (change) =>
    setData((current) => updateSet(current, set.id, change, now()));

  const editCheck = (change) =>
    editSet((item) => ({ ...item, check: change(item.check) }));

  const sayOutdated = (id, cases) =>
    setOutdated((current) => ({ ...current, [id]: cases }));

  function handleCheckChange(part, text) {
    editCheck((check) => ({ ...check, [part]: text }));
    // Bringing back the old limit would now lose what was just typed.
    if (isLimitPart(part)) {
      setUndoable((toast) => (toast?.isLimit ? null : toast));
    }
  }

  // Returns how many cases were added.
  function handleDraft() {
    const result = draftCases(set, newId);
    const message = draftMessage(result);
    sayOutdated(set.id, outdatedCases(set));
    editSet(() => result.set);
    if (result.added === 0) {
      setDone({ id: newId(), message });
      return 0;
    }
    setDone(null);
    setUndoable({
      id: newId(),
      setId: set.id,
      message,
      undo: (item) => undoDraft(item, result.ids, set),
      isDraft: true,
    });
    return result.added;
  }

  function handleRemoveLimit() {
    const before = set.check;
    editCheck(removeLimit);
    if (!hasLimit(before)) return;
    setUndoable({
      id: newId(),
      setId: set.id,
      message: 'Limit removed.',
      undo: (item) => ({ ...item, check: restoreLimit(item.check, before) }),
      isLimit: true,
    });
  }

  function handleUndo() {
    const { setId, undo, isDraft } = undoable;
    setData((current) =>
      selectSet(updateSet(current, setId, undo, now()), setId),
    );
    if (isDraft) sayOutdated(setId, []);
    setCreatedId(null);
    setUndoable(null);
    openEditor();
  }

  if (!set) {
    return (
      <Workspace
        title={TOOL_NAME}
        editor={
          <EmptyState
            heading="Write the test cases that prove a rule"
            text="Turn one rule into the test cases that prove it. Say what you are testing, and see which cases are still missing."
          >
            <Button onClick={handleNew}>Write your first test set</Button>
          </EmptyState>
        }
      />
    );
  }

  const workspace = (
    <Workspace
      title={TOOL_NAME}
      itemsLabel="Your test sets"
      backLabel="Back to your test sets"
      editorOpen={editorOpen}
      onBack={closeEditor}
      items={
        <ItemList
          heading="Your test sets"
          newLabel="New test set"
          items={data.sets.map((item) => {
            const status = setStatus(item);
            return {
              id: item.id,
              title: item.title,
              status,
              ready: status === STATUS.ready,
            };
          })}
          selectedId={set.id}
          onSelect={handleSelect}
          onNew={handleNew}
        />
      }
      editor={
        <Panel>
          <div className={styles.editor}>
            <Fragment key={set.id}>
              <TitleField
                label="Test set title"
                limit={TITLE_LIMIT}
                title={set.title}
                renamed={set.renamed}
                onRename={(title) => editSet((item) => renameSet(item, title))}
              />
              <SentenceBuilder
                label="The rule"
                autoFocus={set.id === createdId}
                onChange={(_, text) => editSet((item) => setRule(item, text))}
                segments={[
                  'Rule: ',
                  {
                    id: 'rule',
                    label: 'What are you testing?',
                    prompt: 'what are you testing?',
                    limit: RULE_LIMIT,
                    value: set.rule,
                  },
                ]}
              />
              <DraftSection
                check={set.check}
                hasCases={set.cases.length > 0}
                outdated={(outdated[set.id] ?? []).filter((item) =>
                  set.cases.includes(item),
                )}
                onChange={handleCheckChange}
                onRemoveLimit={handleRemoveLimit}
                onDraft={handleDraft}
              />
              {set.cases.length > 0 && <CaseList cases={set.cases} />}
            </Fragment>
          </div>
        </Panel>
      }
    />
  );

  return (
    <>
      {workspace}
      <Toast
        ref={toastRef}
        toasts={[
          done,
          undoable && {
            id: undoable.id,
            message: undoable.message,
            action: 'Undo',
            onAction: handleUndo,
          },
        ].filter(Boolean)}
        onClose={closeToast}
      />
    </>
  );
}
