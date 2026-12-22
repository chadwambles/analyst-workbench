import { Fragment, useCallback, useRef, useState } from 'react';
import Button from '../../components/Button.jsx';
import Callout from '../../components/Callout.jsx';
import ChecksTable from '../../components/ChecksTable.jsx';
import CountBar from '../../components/CountBar.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import FileButton from '../../components/FileButton.jsx';
import ItemList from '../../components/ItemList.jsx';
import Notice from '../../components/Notice.jsx';
import Panel from '../../components/Panel.jsx';
import SentenceBuilder from '../../components/SentenceBuilder.jsx';
import Toast from '../../components/Toast.jsx';
import Workspace from '../../components/Workspace.jsx';
import { copyText, downloadFile, toCsv } from '../../lib/export.js';
import { newId } from '../../lib/ids.js';
import { useEditorScreen } from '../../lib/useEditorScreen.js';
import { useSavedWork } from '../../lib/useSavedWork.js';
import styles from './index.module.css';
import {
  addCheck,
  addStory,
  backupName,
  CHECK_LIMIT,
  copyStory,
  countLabels,
  createStory,
  CSV_COLUMNS,
  csvRows,
  deleteCheck,
  deleteStory,
  EMPTY,
  isSameWork,
  isSavedWork,
  nextStep,
  PARTS,
  readBackup,
  renameStory,
  restoreCheck,
  restoreQuestion,
  restoreStory,
  selectStory,
  setPart,
  STATUS,
  storyStatus,
  toBackup,
  toMarkdown,
  updateCheck,
  updateStory,
} from './logic.js';
import SaveNotice from './SaveNotice.jsx';
import TitleField from './TitleField.jsx';

const TOOL_ID = 'user-story-writer';
const TOOL_NAME = 'User story writer';
const now = () => new Date().toISOString();

// saveAs and start are only for the page with sample stories.
export default function UserStoryWriter({ saveAs = TOOL_ID, start = EMPTY }) {
  const work = useSavedWork(saveAs, {
    empty: start,
    isValid: isSavedWork,
    isSame: isSameWork,
  });
  const { data } = work;
  // Under 700px the editor covers the list, so the screen tracks which shows.
  const { editorOpen, openEditor, closeEditor } = useEditorScreen();
  // The story just made, so its sentence is ready to type in.
  const [createdId, setCreatedId] = useState(null);
  // The check just added, so its Given cell is ready to type in.
  const [newCheckId, setNewCheckId] = useState(null);
  // The copy just made, so its title is ready to change.
  const [copiedId, setCopiedId] = useState(null);
  // The last delete: { id, undo }, while it can be undone.
  const [deleted, setDeleted] = useState(null);

  // What an export just did: { id, message }.
  const [done, setDone] = useState(null);
  // An export that failed, or a backup to ask about: { id, message, backup }.
  const [ask, setAsk] = useState(null);

  const editorRef = useRef(null);
  const toastRef = useRef(null);
  const closeToast = useCallback((id) => {
    const keepOthers = (toast) => (toast?.id === id ? null : toast);
    setDeleted(keepOthers);
    setDone(keepOthers);
  }, []);

  const story =
    data.stories.find(({ id }) => id === data.selectedId) ?? data.stories[0];

  function clearFocusTargets() {
    setCreatedId(null);
    setCopiedId(null);
    setNewCheckId(null);
  }

  // Opens the editor with nothing chosen to type in yet.
  function showStory() {
    clearFocusTargets();
    openEditor();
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
    clearFocusTargets();
    closeEditor();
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

  const sayDone = (message) => setDone({ id: newId(), message });
  const sayFailed = (message) => setAsk({ id: newId(), message });

  async function handleCopy() {
    const { status } = await copyText(toMarkdown(story));
    if (status !== 'ok') {
      return sayFailed(
        'The story could not be copied. Your browser blocked it.',
      );
    }
    setAsk(null);
    sayDone('Copied.');
  }

  function handleDownload(name, content, type) {
    const { status } = downloadFile(name, content, type);
    if (status !== 'ok') return sayFailed('The download could not be started.');
    setAsk(null);
  }

  function handleBackupFile(text) {
    const backup = text === null ? null : readBackup(text);
    if (!backup) {
      return sayFailed(
        'That file could not be read as a backup. Nothing has changed.',
      );
    }
    if (data.stories.length === 0) return restore(backup);
    setAsk({ id: newId(), backup });
  }

  function restore(backup) {
    work.update(() => backup);
    clearFocusTargets();
    closeEditor();
    setAsk(null);
    // An older Undo is about work that has been replaced.
    setDeleted(null);
    sayDone('Backup restored.');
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
      toasts={[
        done,
        deleted && {
          id: deleted.id,
          message: 'Deleted.',
          action: 'Undo',
          onAction: handleUndo,
        },
      ].filter(Boolean)}
      onClose={closeToast}
    />
  );

  const notice = (work.problem || ask) && (
    <>
      {work.problem && <SaveNotice work={work} />}
      {ask?.backup && (
        <Notice
          key={ask.id}
          takeFocus
          message={restoreQuestion(
            data.stories.length,
            ask.backup.stories.length,
          )}
        >
          <Button variant="white" onClick={() => restore(ask.backup)}>
            Replace my stories
          </Button>
          <Button variant="white" onClick={() => setAsk(null)}>
            Cancel
          </Button>
        </Notice>
      )}
      {ask && !ask.backup && (
        <Notice key={ask.id} takeFocus message={ask.message}>
          <Button variant="white" onClick={() => setAsk(null)}>
            Close
          </Button>
        </Notice>
      )}
    </>
  );

  const restoreButton = (
    <FileButton accept=".json,application/json" onText={handleBackupFile}>
      Restore backup
    </FileButton>
  );

  if (!story) {
    return (
      <>
        <Workspace
          title={TOOL_NAME}
          notice={notice}
          editor={
            <EmptyState
              heading="Write a user story that can be tested"
              text="Fill in who, what and why, then add checks for what should be allowed, what should be refused, and where the line sits. The tool shows what is still missing until the story is ready."
            >
              <Button onClick={handleNew}>Write your first story</Button>
              {restoreButton}
            </EmptyState>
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
        onBack={closeEditor}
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
            footer={
              <div className={styles.actions}>
                <Button
                  variant="quiet"
                  onClick={() =>
                    handleDownload(
                      backupName(new Date()),
                      toBackup(data),
                      'application/json',
                    )
                  }
                >
                  Download backup
                </Button>
                {restoreButton}
              </div>
            }
          />
        }
        editor={
          <Panel footer={<CountBar counts={countLabels(story)} />}>
            <div ref={editorRef} className={styles.editor}>
              <Fragment key={story.id}>
                <div className={styles.top}>
                  <div className={styles.title}>
                    <TitleField
                      autoFocus={story.id === copiedId}
                      title={story.title}
                      renamed={story.renamed}
                      onRename={(title) =>
                        editStory((item) => renameStory(item, title))
                      }
                    />
                  </div>
                  <div className={styles.actions}>
                    <Button variant="quiet" onClick={handleCopy}>
                      Copy as Markdown
                    </Button>
                    <Button
                      variant="quiet"
                      onClick={() =>
                        handleDownload(
                          'user-stories.csv',
                          toCsv(CSV_COLUMNS, csvRows(data)),
                          'text/csv;charset=utf-8',
                        )
                      }
                    >
                      Download CSV
                    </Button>
                  </div>
                </div>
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
