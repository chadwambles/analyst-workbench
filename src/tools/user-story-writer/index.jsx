import { Fragment, useCallback, useRef, useState } from 'react';
import Button from '../../components/Button.jsx';
import Callout from '../../components/Callout.jsx';
import ChecksTable from '../../components/ChecksTable.jsx';
import CountBar from '../../components/CountBar.jsx';
import ItemList from '../../components/ItemList.jsx';
import Panel from '../../components/Panel.jsx';
import SentenceBuilder from '../../components/SentenceBuilder.jsx';
import Toast from '../../components/Toast.jsx';
import Workspace from '../../components/Workspace.jsx';
import { newId } from '../../lib/ids.js';
import { useSavedWork } from '../../lib/useSavedWork.js';
import styles from './index.module.css';
import {
  addCheck,
  addStory,
  CHECK_LIMIT,
  copyStory,
  countLabels,
  createStory,
  deleteCheck,
  deleteStory,
  EMPTY,
  isSameWork,
  isSavedWork,
  nextStep,
  PARTS,
  renameStory,
  restoreCheck,
  restoreStory,
  selectStory,
  setPart,
  STATUS,
  storyStatus,
  updateCheck,
  updateStory,
} from './logic.js';
import SaveNotice from './SaveNotice.jsx';
import TitleField from './TitleField.jsx';

const TOOL_ID = 'user-story-writer';
const TOOL_NAME = 'User story writer';
const SAVING = { empty: EMPTY, isValid: isSavedWork, isSame: isSameWork };
const now = () => new Date().toISOString();

export default function UserStoryWriter() {
  const work = useSavedWork(TOOL_ID, SAVING);
  const { data } = work;
  // Under 700px the editor covers the list, so the screen tracks which shows.
  const [editorOpen, setEditorOpen] = useState(false);
  // The story just made, so its sentence is ready to type in.
  const [createdId, setCreatedId] = useState(null);
  // The check just added, so its Given cell is ready to type in.
  const [newCheckId, setNewCheckId] = useState(null);

  // The copy just made, so its title is ready to change.
  const [copiedId, setCopiedId] = useState(null);
  // The last delete: { id, undo }, while it can be undone.
  const [deleted, setDeleted] = useState(null);

  const editorRef = useRef(null);
  const toastRef = useRef(null);
  const closeToast = useCallback(() => setDeleted(null), []);

  const story =
    data.stories.find(({ id }) => id === data.selectedId) ?? data.stories[0];
  const notice = work.problem && <SaveNotice work={work} />;

  // Opens the editor with nothing chosen to type in yet.
  function showStory() {
    setCreatedId(null);
    setCopiedId(null);
    setNewCheckId(null);
    setEditorOpen(true);
  }

  function handleNew() {
    const created = createStory(newId(), now());
    work.update((current) => addStory(current, created));
    showStory();
    setCreatedId(created.id);
  }

  function handleDuplicate() {
    const copy = copyStory(story, newId, now());
    work.update((current) => addStory(current, copy));
    showStory();
    setCopiedId(copy.id);
  }

  function handleDeleteStory() {
    const before = data;
    const { id } = story;
    // The pressed button is about to go. From here, Tab goes to Undo.
    toastRef.current.focus();
    work.update((current) => deleteStory(current, id));
    showStory();
    setEditorOpen(false);
    setDeleted({
      id: newId(),
      undo: (current) => restoreStory(current, before, id),
    });
  }

  function handleDeleteCheck(checkId) {
    const before = story;
    editStory((item) => deleteCheck(item, checkId));
    setDeleted({
      id: newId(),
      checkId,
      undo: (current) => restoreCheck(current, before, checkId),
    });
  }

  function handleUndo() {
    work.update(deleted.undo);
    showStory();
    // Focus goes to the check that came back.
    setNewCheckId(deleted.checkId ?? null);
    setDeleted(null);
  }

  function editStory(change) {
    work.update((current) => updateStory(current, story.id, change, now()));
  }

  function handleAddCheck(kind) {
    const id = newId();
    editStory((item) => addCheck(item, id, kind));
    setNewCheckId(id);
  }

  // Goes to the empty field, or adds the check that is missing.
  function handleNextStep({ kind, fieldId }) {
    if (!fieldId) return handleAddCheck(kind);
    editorRef.current.querySelector(`[data-field-id="${fieldId}"]`).focus();
  }

  function handleSelect(id) {
    work.update((current) => selectStory(current, id));
    showStory();
  }

  const toast = (
    <Toast
      ref={toastRef}
      toast={
        deleted && {
          id: deleted.id,
          message: 'Deleted.',
          action: 'Undo',
          onAction: handleUndo,
        }
      }
      onClose={closeToast}
    />
  );

  if (!story) {
    return (
      <>
        <Workspace
          title={TOOL_NAME}
          notice={notice}
          editor={
            <Panel>
              <div className={styles.empty}>
                <p>Write a user story that can be tested.</p>
                <Button onClick={handleNew}>Write your first story</Button>
              </div>
            </Panel>
          }
        />
        {toast}
      </>
    );
  }

  const next = nextStep(story);

  const sentencePart = (id, label, after) => ({
    id,
    label,
    after,
    value: story[id],
    ...PARTS[id],
  });

  return (
    <>
      <Workspace
        title={TOOL_NAME}
        notice={notice}
        itemsLabel="Your stories"
        backLabel="Back to your stories"
        editorOpen={editorOpen}
        onBack={() => setEditorOpen(false)}
        items={
          <ItemList
            heading="Your stories"
            newLabel="New story"
            items={data.stories.map((item) => {
              const status = storyStatus(item);
              return {
                id: item.id,
                title: item.title,
                status,
                ready: status === STATUS.ready,
              };
            })}
            selectedId={story.id}
            onSelect={handleSelect}
            onNew={handleNew}
          />
        }
        editor={
          <Panel footer={<CountBar counts={countLabels(story)} />}>
            <div ref={editorRef} className={styles.editor}>
              <Fragment key={story.id}>
                <TitleField
                  autoFocus={story.id === copiedId}
                  title={story.title}
                  renamed={story.renamed}
                  onRename={(title) =>
                    editStory((item) => renameStory(item, title))
                  }
                />
                <SentenceBuilder
                  label="Story sentence"
                  autoFocus={story.id === createdId}
                  onChange={(part, text) =>
                    editStory((item) => setPart(item, part, text))
                  }
                  segments={[
                    'As a ',
                    sentencePart('who', 'Who is this for?', ','),
                    ' I want ',
                    sentencePart('what', 'What do they want?', ','),
                    ' so that ',
                    sentencePart('why', 'Why does it matter?', '.'),
                  ]}
                />
                <ChecksTable
                  checks={story.checks}
                  limit={CHECK_LIMIT}
                  newId={newCheckId}
                  onAdd={() => handleAddCheck()}
                  onChange={(id, part, value) =>
                    editStory((item) => updateCheck(item, id, part, value))
                  }
                  onDelete={handleDeleteCheck}
                />
                {next && (
                  <Callout
                    label="What is missing"
                    kind={next.kind}
                    message={next.message}
                    action={next.action}
                    onAction={() => handleNextStep(next)}
                  />
                )}
              </Fragment>
              <div className={styles.actions}>
                <Button variant="quiet" onClick={handleDuplicate}>
                  Duplicate story
                </Button>
                <Button variant="quiet" onClick={handleDeleteStory}>
                  Delete story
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
