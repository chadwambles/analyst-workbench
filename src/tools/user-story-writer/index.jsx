import { useState } from 'react';
import Button from '../../components/Button.jsx';
import ChecksTable from '../../components/ChecksTable.jsx';
import ItemList from '../../components/ItemList.jsx';
import Panel from '../../components/Panel.jsx';
import SentenceBuilder from '../../components/SentenceBuilder.jsx';
import Workspace from '../../components/Workspace.jsx';
import { newId } from '../../lib/ids.js';
import styles from './index.module.css';
import {
  addCheck,
  addStory,
  CHECK_LIMIT,
  createStory,
  deleteCheck,
  EMPTY,
  PARTS,
  renameStory,
  selectStory,
  setPart,
  STATUS,
  storyStatus,
  updateCheck,
  updateStory,
} from './logic.js';
import TitleField from './TitleField.jsx';

const TOOL_NAME = 'User story writer';
const now = () => new Date().toISOString();

export default function UserStoryWriter() {
  const [data, setData] = useState(EMPTY);
  // Under 700px the editor covers the list, so the screen tracks which shows.
  const [editorOpen, setEditorOpen] = useState(false);
  // The story just made, so its sentence is ready to type in.
  const [createdId, setCreatedId] = useState(null);
  // The check just added, so its Given cell is ready to type in.
  const [newCheckId, setNewCheckId] = useState(null);

  const story = data.stories.find(({ id }) => id === data.selectedId);

  function handleNew() {
    const created = createStory(newId(), now());
    setData((current) => addStory(current, created));
    setCreatedId(created.id);
    setNewCheckId(null);
    setEditorOpen(true);
  }

  function editStory(change) {
    setData((current) => updateStory(current, story.id, change, now()));
  }

  function handleAddCheck() {
    const id = newId();
    editStory((item) => addCheck(item, id));
    setNewCheckId(id);
  }

  function handleSelect(id) {
    setData((current) => selectStory(current, id));
    setCreatedId(null);
    setNewCheckId(null);
    setEditorOpen(true);
  }

  if (!story) {
    return (
      <Workspace
        title={TOOL_NAME}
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
        <Panel>
          <div key={story.id} className={styles.editor}>
            <TitleField
              title={story.title}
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
              onAdd={handleAddCheck}
              onChange={(id, part, value) =>
                editStory((item) => updateCheck(item, id, part, value))
              }
              onDelete={(id) => editStory((item) => deleteCheck(item, id))}
            />
          </div>
        </Panel>
      }
    />
  );
}
