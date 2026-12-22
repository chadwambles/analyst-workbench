import { useRef, useState } from 'react';
import Button from '../../components/Button.jsx';
import Callout from '../../components/Callout.jsx';
import ChecksTable from '../../components/ChecksTable.jsx';
import CountBar from '../../components/CountBar.jsx';
import ItemList from '../../components/ItemList.jsx';
import Panel from '../../components/Panel.jsx';
import SentenceBuilder from '../../components/SentenceBuilder.jsx';
import Workspace from '../../components/Workspace.jsx';
import { newId } from '../../lib/ids.js';
import { useSavedWork } from '../../lib/useSavedWork.js';
import styles from './index.module.css';
import {
  addCheck,
  addStory,
  CHECK_LIMIT,
  countLabels,
  createStory,
  deleteCheck,
  EMPTY,
  isSameWork,
  isSavedWork,
  nextStep,
  PARTS,
  renameStory,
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

  const editorRef = useRef(null);

  const story =
    data.stories.find(({ id }) => id === data.selectedId) ?? data.stories[0];
  const notice = work.problem && <SaveNotice work={work} />;

  function handleNew() {
    const created = createStory(newId(), now());
    work.update((current) => addStory(current, created));
    setCreatedId(created.id);
    setNewCheckId(null);
    setEditorOpen(true);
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
    setCreatedId(null);
    setNewCheckId(null);
    setEditorOpen(true);
  }

  if (!story) {
    return (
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
          <div key={story.id} ref={editorRef} className={styles.editor}>
            <TitleField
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
              onDelete={(id) => editStory((item) => deleteCheck(item, id))}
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
          </div>
        </Panel>
      }
    />
  );
}
