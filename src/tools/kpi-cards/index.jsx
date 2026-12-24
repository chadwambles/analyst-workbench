import { Fragment, useCallback, useRef, useState } from 'react';
import Button from '../../components/Button.jsx';
import Callout from '../../components/Callout.jsx';
import CountBar from '../../components/CountBar.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import ItemList from '../../components/ItemList.jsx';
import Panel from '../../components/Panel.jsx';
import SaveNotice from '../../components/SaveNotice.jsx';
import TitleField from '../../components/TitleField.jsx';
import Toast from '../../components/Toast.jsx';
import Workspace from '../../components/Workspace.jsx';
import { newId } from '../../lib/ids.js';
import { useEditorScreen } from '../../lib/useEditorScreen.js';
import { useSavedWork } from '../../lib/useSavedWork.js';
import styles from './index.module.css';
import CardFields from './CardFields.jsx';
import FinishedCard from './FinishedCard.jsx';
import {
  addCard,
  cardStatus,
  changePart,
  copyCard,
  countLabels,
  createCard,
  deleteCard,
  EMPTY,
  isSameWork,
  isSavedWork,
  nextStep,
  renameCard,
  restoreCard,
  selectCard,
  settleNumber,
  STATUS,
  TITLE_LIMIT,
  UNTITLED,
  updateCard,
} from './logic.js';

const TOOL_ID = 'kpi-cards';
const TOOL_NAME = 'KPI cards';
const now = () => new Date().toISOString();

export default function KpiCards() {
  const work = useSavedWork(TOOL_ID, {
    empty: EMPTY,
    isValid: isSavedWork,
    isSame: isSameWork,
  });
  const { data } = work;
  // Under 700px the editor covers the list, so the screen tracks which shows.
  const { editorOpen, openEditor, closeEditor } = useEditorScreen();
  // The card just made, so its title is ready to change.
  const [createdId, setCreatedId] = useState(null);
  // The last delete, while it can be undone: { id, message, cardId, deletedFrom }.
  // deletedFrom is the work from before the card was deleted.
  const [undoable, setUndoable] = useState(null);
  const toastRef = useRef(null);
  const editorRef = useRef(null);
  const closeToast = useCallback((id) => {
    const keepOthers = (toast) => (toast?.id === id ? null : toast);
    setUndoable(keepOthers);
  }, []);
  const card =
    data.cards.find(({ id }) => id === data.selectedId) ?? data.cards[0];

  // Work from another tab may still have a deleted card.
  const canUndo =
    undoable && !data.cards.some(({ id }) => id === undoable.cardId);

  function clearFocusTargets() {
    setCreatedId(null);
  }

  function handleNew() {
    const created = createCard(newId(), now());
    work.update((current) => addCard(current, created));
    clearFocusTargets();
    setCreatedId(created.id);
    openEditor();
  }

  function handleSelect(id) {
    work.update((current) => selectCard(current, id));
    clearFocusTargets();
    openEditor();
  }

  function editCard(change) {
    work.update((current) => updateCard(current, card.id, change, now()));
  }

  function handleNextStep({ part }) {
    const field = editorRef.current.querySelector(
      part === 'title' ? 'input' : `[data-field-id="${card.id}-${part}"]`,
    );
    field.focus();
    // The first title is there to be typed over.
    if (part === 'title') field.select();
  }

  function handleDeleteCard() {
    const { id } = card;
    // The pressed button is about to go. From here, Tab goes to Undo.
    toastRef.current.focus();
    work.update((current) => deleteCard(current, id));
    clearFocusTargets();
    closeEditor();
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      cardId: id,
      deletedFrom: data,
    });
  }

  function handleDuplicate() {
    const copy = copyCard(card, newId(), now());
    work.update((current) => addCard(current, copy));
    clearFocusTargets();
    setCreatedId(copy.id);
    openEditor();
  }

  function handleUndo() {
    const { cardId, deletedFrom } = undoable;
    work.update((current) => restoreCard(current, deletedFrom, cardId));
    clearFocusTargets();
    setUndoable(null);
    openEditor();
  }

  const toast = (
    <Toast
      ref={toastRef}
      toasts={[
        canUndo && {
          id: undoable.id,
          message: undoable.message,
          action: 'Undo',
          onAction: handleUndo,
        },
      ].filter(Boolean)}
      onClose={closeToast}
    />
  );

  const notice = work.problem && (
    <SaveNotice toolId={TOOL_ID} items="cards" work={work} />
  );

  if (!card) {
    return (
      <>
        <Workspace
          title={TOOL_NAME}
          notice={notice}
          editor={
            <EmptyState
              heading="Define a number everyone can trust"
              text="Say how it is worked out, where it stands and where it should go. The tool asks what is left out and what could get worse."
            >
              <Button onClick={handleNew}>Start your first card</Button>
            </EmptyState>
          }
        />
        {toast}
      </>
    );
  }

  const next = nextStep(card);

  return (
    <>
      <Workspace
        title={TOOL_NAME}
        notice={notice}
        itemsLabel="Your cards"
        backLabel="Back to your cards"
        editorOpen={editorOpen}
        onBack={closeEditor}
        items={
          <ItemList
            heading="Your cards"
            newLabel="New card"
            items={data.cards.map((item) => {
              const status = cardStatus(item);
              return {
                id: item.id,
                title: item.title,
                status,
                ready: status === STATUS.ready,
              };
            })}
            selectedId={card.id}
            onSelect={handleSelect}
            onNew={handleNew}
          />
        }
        editor={
          <Panel footer={<CountBar counts={countLabels(card)} />}>
            <div ref={editorRef} className={styles.editor}>
              <Fragment key={card.id}>
                <div className={styles.top}>
                  <div className={styles.title}>
                    <TitleField
                      label="Name of the measure"
                      autoFocus={card.id === createdId}
                      limit={TITLE_LIMIT}
                      title={card.title}
                      renamed={card.title !== UNTITLED}
                      onRename={(title) =>
                        editCard((item) => renameCard(item, title))
                      }
                    />
                  </div>
                </div>
                {next && (
                  <Callout
                    label="What is missing"
                    message={next.message}
                    action={next.action}
                    onAction={() => handleNextStep(next)}
                  />
                )}
                <CardFields
                  card={card}
                  onChange={(part, value) =>
                    editCard((item) => changePart(item, part, value))
                  }
                  onSettle={(part) => {
                    if (settleNumber(card, part)[part] !== card[part])
                      editCard((item) => settleNumber(item, part));
                  }}
                />
                <FinishedCard card={card} />
              </Fragment>
              <div className={styles.actions}>
                <Button variant="quiet" onClick={handleDuplicate}>
                  Duplicate card
                </Button>
                <Button variant="quiet" onClick={handleDeleteCard}>
                  Delete card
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
