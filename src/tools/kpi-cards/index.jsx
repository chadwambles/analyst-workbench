import { Fragment, useCallback, useRef, useState } from 'react';
import AgentInstructions from '../../components/AgentInstructions.jsx';
import Button from '../../components/Button.jsx';
import { useDropPlace } from '../../components/dropPlaces.js';
import EmptyState from '../../components/EmptyState.jsx';
import FileButton from '../../components/FileButton.jsx';
import ImportPanel from '../../components/ImportPanel.jsx';
import ItemList from '../../components/ItemList.jsx';
import Menu from '../../components/Menu.jsx';
import NextBar from '../../components/NextBar.jsx';
import Notice from '../../components/Notice.jsx';
import SampleNote from '../../components/SampleNote.jsx';
import SaveNotice from '../../components/SaveNotice.jsx';
import TitleField from '../../components/TitleField.jsx';
import Toast from '../../components/Toast.jsx';
import Workspace from '../../components/Workspace.jsx';
import { focusPage } from '../../lib/focusPage.js';
import { FILE_LIMIT } from '../../lib/import.js';
import { copyText, downloadFile, toCsv } from '../../lib/export.js';
import { goToField } from '../../lib/goToField.js';
import { newId } from '../../lib/ids.js';
import { useEditorScreen } from '../../lib/useEditorScreen.js';
import { useSavedWork } from '../../lib/useSavedWork.js';
import {
  backupName,
  csvRows,
  readBackup,
  restoreQuestion,
  toBackup,
  toMarkdown,
} from './exports.js';
import { cardsFromCsv, cardsFromText } from './import.js';
import CardFields from './CardFields.jsx';
import FinishedCard from './FinishedCard.jsx';
import {
  addCard,
  addImported,
  cardStatus,
  changePart,
  copyCard,
  countLabels,
  createCard,
  CSV_COLUMNS,
  deleteCard,
  EMPTY,
  fullProblem,
  isSameWork,
  isSavedWork,
  nextStep,
  renameCard,
  restoreCard,
  selectCard,
  settleNumber,
  STATUS,
  TITLE_LIMIT,
  undoImport,
  UNTITLED,
  updateCard,
} from './logic.js';
import skill from './SKILL.md?raw';

const TOOL_ID = 'kpi-cards';
const TOOL_NAME = 'KPI cards';
const HOME = `/tools/${TOOL_ID}`;
const GUIDE = `${HOME}/guide`;
const SAMPLE = `${HOME}/sample`;
const now = () => new Date().toISOString();

// saveAs and samples are only for the page with sample cards.
export default function KpiCards({ saveAs = TOOL_ID, samples }) {
  const work = useSavedWork(saveAs, {
    empty: samples ?? EMPTY,
    isValid: isSavedWork,
    isSame: isSameWork,
  });
  const { data } = work;
  // Under 700px the editor covers the list, so the screen tracks which shows.
  const { editorOpen, openEditor, closeEditor } = useEditorScreen();
  // The card just made, so its title is ready to change.
  const [createdId, setCreatedId] = useState(null);
  // Whether the import panel is where the editor goes.
  const [importing, setImporting] = useState(false);

  // The last delete or import, while it can be undone: { id, message, cardId,
  // deletedFrom, importedInto, importedIds }. deletedFrom is the work from before
  // a card was deleted, and importedInto from before an import.
  const [undoable, setUndoable] = useState(null);
  const toastRef = useRef(null);
  const editorRef = useRef(null);
  // What just happened, with nothing to undo: { id, message }.
  const [done, setDone] = useState(null);
  const closeToast = useCallback((id) => {
    const keepOthers = (toast) => (toast?.id === id ? null : toast);
    setUndoable(keepOthers);
    setDone(keepOthers);
  }, []);
  // An export that failed, no room for more cards, or a backup to ask about:
  // { id, message, isFull, backup }.
  const [ask, setAsk] = useState(null);
  const card =
    data.cards.find(({ id }) => id === data.selectedId) ?? data.cards[0];

  // Work from another tab may still have a deleted card.
  const canUndo =
    undoable &&
    (undoable.importedIds ||
      !data.cards.some(({ id }) => id === undoable.cardId));

  function clearFocusTargets() {
    setCreatedId(null);
    setImporting(false);
  }

  // Once there is room again, what it said is no longer true.
  const closeFull = () => setAsk((old) => (old?.isFull ? null : old));

  // Says so when there is no room for this many more.
  function isFull(added, imported) {
    const message = fullProblem(data, added, imported);
    if (message) setAsk({ id: newId(), message, isFull: true });
    else closeFull();
    return message !== '';
  }

  function handleNew() {
    if (isFull(1)) return;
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
    // Taking an import back would now lose what was just typed.
    if (
      undoable?.importedIds?.includes(card.id) &&
      JSON.stringify(change(card)) !== JSON.stringify(card)
    ) {
      setUndoable(null);
    }
  }

  function handleNextStep({ part }) {
    if (part !== 'title') {
      return goToField(editorRef.current, `${card.id}-${part}`);
    }
    const title = editorRef.current.querySelector('[data-title]');
    title.focus();
    // The first title is there to be typed over.
    title.select();
  }

  function handleDeleteCard() {
    const { id } = card;
    // The pressed button is about to go. From here, Tab goes to Undo.
    toastRef.current.focus();
    work.update((current) => deleteCard(current, id));
    // With nothing left to replace, there is nothing to ask.
    if (data.cards.length === 1) setAsk(null);
    closeFull();
    clearFocusTargets();
    setDone(null);
    closeEditor();
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      cardId: id,
      deletedFrom: data,
    });
  }

  function handleDuplicate() {
    if (isFull(1)) return;
    const copy = copyCard(card, newId(), now());
    work.update((current) => addCard(current, copy));
    clearFocusTargets();
    setCreatedId(copy.id);
    openEditor();
  }

  function handleBringBack() {
    // The pressed button is about to go.
    focusPage();
    setUndoable(null);
    work.update(() => samples);
  }

  function handleImport() {
    clearFocusTargets();
    setImporting(true);
    openEditor();
  }

  useDropPlace({
    words: 'Drop it to import cards',
    items: 'cards',
    isOwn: (text) => Boolean(readBackup(text)),
    hasItems: data.cards.length > 0,
    limit: FILE_LIMIT,
    take(file) {
      handleImport();
      setImporting(file);
    },
  });

  function handleCancelImport() {
    setImporting(false);
    closeEditor();
  }

  function handleAddImported(cards) {
    if (isFull(cards.length, true)) return;
    const after = addImported(data, cards, newId, now());
    work.update(() => after);
    clearFocusTargets();
    openEditor();
    setUndoable({
      id: newId(),
      message:
        cards.length === 1 ? 'Added 1 card.' : `Added ${cards.length} cards.`,
      importedInto: data,
      importedIds: after.cards.slice(data.cards.length).map(({ id }) => id),
    });
  }

  // Undo of an import would now take away what the other tab saved. Undo of a
  // delete only ever adds, so it can stay.
  function handleLoadSaved() {
    work.loadSaved();
    closeFull();
    setUndoable((toast) => (toast?.importedIds ? null : toast));
  }

  function handleUndo() {
    const { importedInto, importedIds } = undoable;
    if (importedIds) {
      work.update((current) => undoImport(current, importedInto, importedIds));
      closeFull();
      clearFocusTargets();
      setUndoable(null);
      return closeEditor();
    }
    const { cardId, deletedFrom } = undoable;
    work.update((current) => restoreCard(current, deletedFrom, cardId));
    clearFocusTargets();
    setUndoable(null);
    openEditor();
  }

  const sayFailed = (message) => setAsk({ id: newId(), message });

  async function handleCopy(text, what) {
    const { status } = await copyText(text);
    if (status !== 'ok') {
      return sayFailed(
        `The ${what} could not be copied. Your browser blocked it.`,
      );
    }
    setAsk(null);
    setDone({ id: newId(), message: 'Copied.' });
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
    if (data.cards.length === 0) {
      // The pressed button is about to go.
      focusPage();
      return restore(backup);
    }
    setAsk({ id: newId(), backup });
  }

  function restore(backup) {
    work.update(() => backup);
    clearFocusTargets();
    closeEditor();
    setAsk(null);
    // This is about work that has been replaced.
    setUndoable(null);
    setDone({ id: newId(), message: 'Backup restored.' });
  }

  const toast = (
    <Toast
      ref={toastRef}
      toasts={[
        done,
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

  const notice = (samples || work.problem || ask) && (
    <>
      {samples && <SampleNote items="cards" own={HOME} />}
      {work.problem && (
        <SaveNotice
          toolId={saveAs}
          items="cards"
          work={{ ...work, loadSaved: handleLoadSaved }}
        />
      )}
      {ask?.backup && (
        <Notice
          key={ask.id}
          isQuestion
          takeFocus
          message={restoreQuestion(data.cards.length, ask.backup.cards.length)}
        >
          <Button variant="quiet" onClick={() => restore(ask.backup)}>
            Replace my cards
          </Button>
          <Button variant="quiet" onClick={() => setAsk(null)}>
            Cancel
          </Button>
        </Notice>
      )}
      {ask && !ask.backup && (
        <Notice key={ask.id} takeFocus message={ask.message}>
          <Button variant="quiet" onClick={() => setAsk(null)}>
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
      Import cards
    </Button>
  );

  const instructions = (
    <AgentInstructions
      skill={skill}
      task="define a measure"
      item="a KPI card"
      guide={GUIDE}
      onCopied={() => setDone({ id: newId(), message: 'Copied.' })}
    />
  );

  // The back button on a phone closes the editor, and this with it.
  const importPanel = importing && editorOpen && (
    <ImportPanel
      item="card"
      items="cards"
      pasteHint='Cards in the "Copy as Markdown" layout. Each one starts with a heading, then a line for each part, such as Owner.'
      readFile={cardsFromCsv}
      readText={cardsFromText}
      dropped={importing}
      onAdd={handleAddImported}
      onCancel={handleCancelImport}
    />
  );

  if (!card) {
    return (
      <>
        <Workspace
          title={TOOL_NAME}
          notice={notice}
          editor={
            importPanel || (
              <EmptyState
                heading="Define a number everyone can trust"
                more={instructions}
                text="Say how it is worked out, where it stands and where it should go. The tool asks what is left out and what could get worse."
              >
                <Button onClick={handleNew}>Start your first card</Button>
                {samples ? (
                  <Button variant="quiet" onClick={handleBringBack}>
                    Bring back the sample cards
                  </Button>
                ) : (
                  <Button
                    variant="quiet"
                    to={SAMPLE}
                    onClick={() => window.scrollTo(0, 0)}
                  >
                    See it with sample cards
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
            menu={[
              { words: 'Import cards', onPick: handleImport },
              {
                words: 'Download backup',
                onPick: () =>
                  handleDownload(
                    backupName(new Date()),
                    toBackup(data),
                    'application/json',
                  ),
              },
              {
                words: 'Restore backup',
                accept: '.json,application/json',
                onRead: handleBackupFile,
              },
            ]}
          />
        }
        heading={
          !importPanel && (
            <TitleField
              key={card.id}
              label="Name of the measure"
              autoFocus={card.id === createdId}
              limit={TITLE_LIMIT}
              title={card.title}
              renamed={card.title !== UNTITLED}
              onRename={(title) => editCard((item) => renameCard(item, title))}
            />
          )
        }
        actions={
          !importPanel && (
            <>
              <Menu
                label="Export"
                choices={[
                  {
                    words: 'Copy as Markdown',
                    onPick: () => handleCopy(toMarkdown(card), 'card'),
                  },
                  {
                    words: 'Download CSV',
                    onPick: () =>
                      handleDownload(
                        'kpi-cards.csv',
                        toCsv(CSV_COLUMNS, csvRows(data)),
                        'text/csv;charset=utf-8',
                      ),
                  },
                ]}
              />
              <Menu
                name="More for this card"
                choices={[
                  { words: 'Duplicate card', onPick: handleDuplicate },
                  {
                    words: 'Delete card',
                    once: true,
                    onPick: handleDeleteCard,
                  },
                ]}
              />
            </>
          )
        }
        counts={importPanel ? undefined : countLabels(card)}
        bar={
          !importPanel && (
            <NextBar
              next={next}
              onNext={() => handleNextStep(next)}
              status={cardStatus(card)}
              ready={cardStatus(card) === STATUS.ready}
              counts={countLabels(card)}
              guide={GUIDE}
            />
          )
        }
        editorRef={editorRef}
        editor={
          importPanel || (
            <>
              <Fragment key={card.id}>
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

              {instructions}
            </>
          )
        }
      />
      {toast}
    </>
  );
}
