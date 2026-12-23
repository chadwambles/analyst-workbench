import { Fragment, useState } from 'react';
import Button from '../../components/Button.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ItemList from '../../components/ItemList.jsx';
import Panel from '../../components/Panel.jsx';
import SentenceBuilder from '../../components/SentenceBuilder.jsx';
import TitleField from '../../components/TitleField.jsx';
import Workspace from '../../components/Workspace.jsx';
import { newId } from '../../lib/ids.js';
import { useEditorScreen } from '../../lib/useEditorScreen.js';
import styles from './index.module.css';
import {
  addSet,
  createSet,
  EMPTY,
  renameSet,
  RULE_LIMIT,
  selectSet,
  setRule,
  setStatus,
  STATUS,
  TITLE_LIMIT,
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

  return (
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
            </Fragment>
          </div>
        </Panel>
      }
    />
  );
}
