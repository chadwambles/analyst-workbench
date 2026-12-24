import { Fragment, useCallback, useRef, useState } from 'react';
import AgentInstructions from '../../components/AgentInstructions.jsx';
import Button from '../../components/Button.jsx';
import Callout from '../../components/Callout.jsx';
import ChecksTable from '../../components/ChecksTable.jsx';
import CountBar from '../../components/CountBar.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import FileButton from '../../components/FileButton.jsx';
import ImportPanel from '../../components/ImportPanel.jsx';
import ItemList from '../../components/ItemList.jsx';
import Notice from '../../components/Notice.jsx';
import Panel from '../../components/Panel.jsx';
import Pill from '../../components/Pill.jsx';
import SampleNote from '../../components/SampleNote.jsx';
import SaveNotice from '../../components/SaveNotice.jsx';
import SentenceBuilder from '../../components/SentenceBuilder.jsx';
import TitleField from '../../components/TitleField.jsx';
import Toast from '../../components/Toast.jsx';
import Workspace from '../../components/Workspace.jsx';
import { copyText, downloadFile, toCsv } from '../../lib/export.js';
import { newId } from '../../lib/ids.js';
import { useEditorScreen } from '../../lib/useEditorScreen.js';
import { useSavedWork } from '../../lib/useSavedWork.js';
import { storiesFromCsv, storiesFromText } from './import.js';
import styles from './index.module.css';
import { KIND_PILLS } from './kinds.js';
import {
  addCheck,
  addImported,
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
  undoImport,
  updateCheck,
  updateStory,
  TITLE_LIMIT,
} from './logic.js';
import skill from './SKILL.md?raw';

const TOOL_ID = 'user-story-writer';
const TOOL_NAME = 'User story writer';
const HOME = '/tools/user-story-writer';
const GUIDE = `${HOME}/guide`;
const SAMPLE = `${HOME}/sample`;
const CHECK_COLUMNS = [
  { part: 'given', label: 'Given', prompt: 'the starting point' },
  { part: 'when', label: 'When', prompt: 'what happens' },
  { part: 'then', label: 'Then', prompt: 'what should follow' },
].map((column) => ({ ...column, limit: CHECK_LIMIT }));
const now = () => new Date().toISOString();

// saveAs and samples are only for the page with sample stories.
export default function UserStoryWriter({ saveAs = TOOL_ID, samples }) {
  const work = useSavedWork(saveAs, {
    empty: samples ?? EMPTY,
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
  // The last delete or import, while it can be undone:
  // { id, message, undo, checkId, toList }.
  const [undoable, setUndoable] = useState(null);
  // Whether the import panel is where the editor goes.
  const [importing, setImporting] = useState(false);
  // What an export just did: { id, message }.
  const [done, setDone] = useState(null);
  // An export that failed, or a backup to ask about: { id, message, backup }.
  const [ask, setAsk] = useState(null);

  const editorRef = useRef(null);
  const toastRef = useRef(null);
  const closeToast = useCallback((id) => {
    const keepOthers = (toast) => (toast?.id === id ? null : toast);
    setUndoable(keepOthers);
    setDone(keepOthers);
  }, []);

  const story =
    data.stories.find(({ id }) => id === data.selectedId) ?? data.stories[0];

  function clearFocusTargets() {
    setCreatedId(null);
    setCopiedId(null);
    setNewCheckId(null);
    setImporting(false);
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
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      undo: (current) => restoreStory(current, before, id),
    });
  }

  function handleDeleteCheck(checkId) {
    const before = story;
    editStory((item) => deleteCheck(item, checkId));
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      checkId,
      undo: (current) => restoreCheck(current, before, checkId),
    });
  }

  function handleUndo() {
    work.update(undoable.undo);
    if (undoable.toList) {
      clearFocusTargets();
      closeEditor();
    } else showStory();
    // Focus goes to the check that came back.
    setNewCheckId(undoable.checkId ?? null);
    setUndoable(null);
  }

  function handleImport() {
    showStory();
    setImporting(true);
  }

  function handleCancelImport() {
    setImporting(false);
    closeEditor();
  }

  function handleAddImported(stories) {
    const before = data;
    const after = addImported(before, stories, newId, now());
    work.update(() => after);
    showStory();
    setUndoable({
      id: newId(),
      message:
        stories.length === 1
          ? 'Added 1 story.'
          : `Added ${stories.length} stories.`,
      undo: (current) => undoImport(current, before, after),
      toList: true,
    });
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

  function handleBackupFile({ status, text }) {
    const backup = status === 'ok' ? readBackup(text) : null;
    if (!backup) {
      return sayFailed(
        'That file could not be read as a backup. Nothing has changed.',
      );
    }
    if (data.stories.length === 0) {
      // The pressed button is about to go.
      document.querySelector('main').focus({ preventScroll: true });
      return restore(backup);
    }
    setAsk({ id: newId(), backup });
  }

  function restore(backup) {
    work.update(() => backup);
    clearFocusTargets();
    closeEditor();
    setAsk(null);
    // An older Undo is about work that has been replaced.
    setUndoable(null);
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
        undoable && {
          id: undoable.id,
          message: undoable.message,
          action: 'Undo',
          onAction: handleUndo,
        },
      ].filter(Boolean)}
      onClose={closeToast}
    />
  );

  const notice = (samples || work.problem || ask) && (
    <>
      {samples && <SampleNote items="stories" own={HOME} />}
      {work.problem && (
        <SaveNotice toolId={TOOL_ID} items="stories" work={work} />
      )}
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
    <FileButton accept=".json,application/json" onRead={handleBackupFile}>
      Restore backup
    </FileButton>
  );

  const importButton = (
    <Button variant="quiet" onClick={handleImport}>
      Import stories
    </Button>
  );

  const agentInstructions = (
    <AgentInstructions
      skill={skill}
      task="write stories"
      item="a story"
      guide={GUIDE}
      onCopied={() => sayDone('Copied.')}
    />
  );

  // The back button on a phone closes the editor, and this with it.
  const importPanel = importing && editorOpen && (
    <ImportPanel
      item="story"
      items="stories"
      pasteHint='Stories in the "Copy as Markdown" layout. Each one starts with a heading.'
      readFile={storiesFromCsv}
      readText={storiesFromText}
      onAdd={handleAddImported}
      onCancel={handleCancelImport}
    />
  );

  if (!story) {
    return (
      <>
        <Workspace
          title={TOOL_NAME}
          notice={notice}
          editor={
            importPanel || (
              <EmptyState
                heading="Write a user story that can be tested"
                more={agentInstructions}
                text="Fill in who, what and why, then add checks for what should be allowed, what should be refused, and where the line sits. The tool shows what is still missing until the story is ready."
              >
                <Button onClick={handleNew}>Write your first story</Button>
                {samples ? (
                  <Button
                    variant="quiet"
                    onClick={(event) => {
                      // The pressed button is about to go.
                      event.currentTarget
                        .closest('main')
                        .focus({ preventScroll: true });
                      setUndoable(null);
                      work.update(() => samples);
                    }}
                  >
                    Bring back the sample stories
                  </Button>
                ) : (
                  <Button
                    variant="quiet"
                    to={SAMPLE}
                    onClick={() => window.scrollTo(0, 0)}
                  >
                    See it with sample stories
                  </Button>
                )}
                {importButton}
                {restoreButton}
              </EmptyState>
            )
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
                {importButton}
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
          importPanel || (
            <Panel
              footer={<CountBar counts={countLabels(story)} guide={GUIDE} />}
            >
              <div ref={editorRef} className={styles.editor}>
                <Fragment key={story.id}>
                  <div className={styles.top}>
                    <div className={styles.title}>
                      <TitleField
                        label="Story title"
                        limit={TITLE_LIMIT}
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
                    name="Checks"
                    item="check"
                    kinds={KIND_PILLS}
                    columns={CHECK_COLUMNS}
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
                      pill={
                        next.kind && (
                          <Pill color={KIND_PILLS[next.kind].color}>
                            {KIND_PILLS[next.kind].words}
                          </Pill>
                        )
                      }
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
                  <Button variant="quiet" once onClick={handleDeleteStory}>
                    Delete story
                  </Button>
                </div>
                {agentInstructions}
              </div>
            </Panel>
          )
        }
      />
      {toast}
    </>
  );
}
