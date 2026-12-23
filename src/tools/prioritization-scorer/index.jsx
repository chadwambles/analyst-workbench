import { Fragment, useState } from 'react';
import Button from '../../components/Button.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ItemList from '../../components/ItemList.jsx';
import Panel from '../../components/Panel.jsx';
import TitleField from '../../components/TitleField.jsx';
import Workspace from '../../components/Workspace.jsx';
import { newId } from '../../lib/ids.js';
import { useEditorScreen } from '../../lib/useEditorScreen.js';
import { useSavedWork } from '../../lib/useSavedWork.js';
import styles from './index.module.css';
import {
  addRanking,
  changeMethod,
  createRanking,
  EMPTY,
  isSameWork,
  isSavedWork,
  renameRanking,
  selectRanking,
  STATUS,
  rankingStatus,
  TITLE_LIMIT,
  UNTITLED,
  updateRanking,
} from './logic.js';
import MethodFields from './MethodFields.jsx';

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

  const ranking =
    data.rankings.find(({ id }) => id === data.selectedId) ?? data.rankings[0];

  function clearFocusTargets() {
    setCreatedId(null);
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

  return (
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
        <Panel>
          <div className={styles.editor}>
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
              />
            </Fragment>
          </div>
        </Panel>
      }
    />
  );
}
