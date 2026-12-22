import { useState } from 'react';
import Button from '../../components/Button.jsx';
import ItemList from '../../components/ItemList.jsx';
import Panel from '../../components/Panel.jsx';
import Workspace from '../../components/Workspace.jsx';
import { newId } from '../../lib/ids.js';
import styles from './index.module.css';
import {
  addStory,
  createStory,
  EMPTY,
  renameStory,
  selectStory,
  STATUS,
  storyStatus,
  updateStory,
} from './logic.js';
import TitleField from './TitleField.jsx';

const TOOL_NAME = 'User story writer';
const now = () => new Date().toISOString();

export default function UserStoryWriter() {
  const [data, setData] = useState(EMPTY);
  // Under 700px the editor covers the list, so the screen tracks which shows.
  const [editorOpen, setEditorOpen] = useState(false);
  // The story just made, so its title is ready to type in.
  const [createdId, setCreatedId] = useState(null);

  const story = data.stories.find(({ id }) => id === data.selectedId);

  function handleNew() {
    const created = createStory(newId(), now());
    setData((current) => addStory(current, created));
    setCreatedId(created.id);
    setEditorOpen(true);
  }

  function handleSelect(id) {
    setData((current) => selectStory(current, id));
    setCreatedId(null);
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
          <TitleField
            key={story.id}
            title={story.title}
            autoFocus={story.id === createdId}
            onRename={(title) =>
              setData((current) =>
                updateStory(
                  current,
                  story.id,
                  (item) => renameStory(item, title),
                  now(),
                ),
              )
            }
          />
        </Panel>
      }
    />
  );
}
