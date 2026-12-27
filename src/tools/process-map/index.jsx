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
import { measureText } from '../../lib/drawing.js';
import { copyText, downloadFile, toCsv } from '../../lib/export.js';
import { goToField } from '../../lib/goToField.js';
import { newId } from '../../lib/ids.js';
import { makePicture, pictureName } from '../../lib/picture.js';
import { useEditorScreen } from '../../lib/useEditorScreen.js';
import { useSavedWork } from '../../lib/useSavedWork.js';
import { layOut, toShapes } from './diagram.js';
import BesideSteps from './BesideSteps.jsx';
import Diagram from './Diagram.jsx';
import {
  backupName,
  csvRows,
  readBackup,
  restoreQuestion,
  toBackup,
  toMarkdown,
} from './exports.js';
import { mapsFromCsv, mapsFromText } from './import.js';
import { isFilled, NEXT } from './flow.js';
import {
  addImported,
  addMap,
  addStep,
  arrowsTo,
  asksForReason,
  changeReason,
  copyMap,
  countLabels,
  createMap,
  CSV_COLUMNS,
  deleteMap,
  deleteSteps,
  EMPTY,
  isFull,
  isSameWork,
  isSavedWork,
  renameMap,
  selectMap,
  STATUS,
  mapStatus,
  moveStep,
  nextStep,
  restoreMap,
  restoreStep,
  TITLE_LIMIT,
  undoImport,
  UNTITLED,
  updateMap,
  updateStep,
} from './logic.js';
import { addSeveral } from './paste.js';
import ReasonField from './ReasonField.jsx';
import skill from './SKILL.md?raw';
import StepList from './StepList.jsx';

const TOOL_ID = 'process-map';
const TOOL_NAME = 'Process map';
const HOME = `/tools/${TOOL_ID}`;
const GUIDE = `${HOME}/guide`;
const SAMPLE = `${HOME}/sample`;
const now = () => new Date().toISOString();

// saveAs and samples are only for the page with sample maps.
export default function ProcessMap({ saveAs = TOOL_ID, samples }) {
  const work = useSavedWork(saveAs, {
    empty: samples ?? EMPTY,
    isValid: isSavedWork,
    isSame: isSameWork,
  });
  const { data } = work;
  // Under 700px the editor covers the list, so the screen tracks which shows.
  const { editorOpen, openEditor, closeEditor } = useEditorScreen();
  // The map just made, so its title is ready to change.
  const [createdId, setCreatedId] = useState(null);
  // The step just added, so its name is ready to type in.
  const [newStepId, setNewStepId] = useState(null);

  // R5. Who did the step before the visitor started typing in it: { id, who }. The
  // lanes would jump with every letter.
  const [typingWho, setTypingWho] = useState(null);

  // Whether the import panel is where the editor goes.
  const [importing, setImporting] = useState(false);

  // The last delete, paste or import, while it can be undone: { id, message, mapId,
  // held, addedIds, deletedFrom, importedInto, importedIds }. held is a deleted
  // step, as { step, index, arrows }. deletedFrom is the work from before a map was
  // deleted, and importedInto from before an import.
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
  // An export that failed, or a backup to ask about: { id, message, backup }.
  const [ask, setAsk] = useState(null);
  // What is in the boxes for adding several steps, by map. A box without text
  // here is closed.
  const [pasted, setPasted] = useState({});

  const map =
    data.maps.find(({ id }) => id === data.selectedId) ?? data.maps[0];

  // Work from another tab may no longer have the map of a deleted step, or may
  // still have what was deleted. A full map has no room for a step to come back to.
  const changed = data.maps.find(({ id }) => id === undoable?.mapId);
  function canStillUndo({ held, deletedFrom, importedIds }) {
    if (importedIds) return true;
    if (deletedFrom) return !changed;
    if (!changed || !held) return changed;
    return (
      !isFull(changed) && !changed.steps.some(({ id }) => id === held.step.id)
    );
  }
  const canUndo = undoable && canStillUndo(undoable);

  function clearFocusTargets() {
    setCreatedId(null);
    setNewStepId(null);
    setImporting(false);
  }

  function handleNew() {
    const created = createMap(newId(), now());
    work.update((current) => addMap(current, created));
    clearFocusTargets();
    setCreatedId(created.id);
    openEditor();
  }

  function handleSelect(id) {
    work.update((current) => selectMap(current, id));
    clearFocusTargets();
    openEditor();
  }

  function editMap(change) {
    work.update((current) => updateMap(current, map.id, change, now()));
    // Taking a paste or an import back would now lose what was just typed or chosen.
    const { addedIds, importedIds } = undoable ?? {};
    if (!addedIds && !importedIds?.includes(map.id)) return;
    const chosen = (item) =>
      JSON.stringify(
        importedIds
          ? item
          : [
              item.steps.filter(({ id }) => addedIds.includes(id)),
              arrowsTo(item, addedIds),
            ],
      );
    if (chosen(change(map)) !== chosen(map)) setUndoable(null);
  }

  function handleAddStep() {
    const id = newId();
    editMap((item) => addStep(item, id));
    setNewStepId(id);
  }

  // Goes to the field, or adds a step.
  function handleNextStep({ fieldId }) {
    if (!fieldId) return handleAddStep();
    goToField(editorRef.current, fieldId);
  }

  function handleChangeStep(id, part, value) {
    // An arrow that is chosen again is not one to bring back.
    setUndoable((toast) =>
      toast?.held
        ? {
            ...toast,
            held: {
              ...toast.held,
              arrows: toast.held.arrows.filter(
                (arrow) => arrow.id !== id || arrow.part !== part,
              ),
            },
          }
        : toast,
    );
    editMap((item) => updateStep(item, id, part, value));
    // Now it goes to a pasted step, without its id.
    const below = map.steps[map.steps.findIndex((one) => one.id === id) + 1];
    if (value === NEXT && undoable?.addedIds?.includes(below?.id)) {
      setUndoable(null);
    }
  }

  function handleMoveStep(id, place) {
    editMap((item) => moveStep(item, id, place));
    if (undoable?.addedIds?.includes(id)) setUndoable(null);
  }

  // Returns a problem in words, or null.
  function handleAddSeveral(text) {
    const { problem, map: after, ids, message } = addSeveral(map, text, newId);
    if (problem) return problem;
    editMap(() => after);
    setUndoable({ id: newId(), message, mapId: map.id, addedIds: ids });
    return null;
  }

  function handleDeleteStep(id) {
    const index = map.steps.findIndex((step) => step.id === id);
    editMap((item) => deleteSteps(item, [id]));
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      mapId: map.id,
      held: { step: map.steps[index], index, arrows: arrowsTo(map, [id]) },
    });
  }

  function handleDeleteMap() {
    const { id } = map;
    // The pressed button is about to go. From here, Tab goes to Undo.
    toastRef.current.focus();
    work.update((current) => deleteMap(current, id));
    // With nothing left to replace, there is nothing to ask.
    if (data.maps.length === 1) setAsk(null);
    setDone(null);
    clearFocusTargets();
    closeEditor();
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      mapId: id,
      deletedFrom: data,
    });
  }

  function handleDuplicate() {
    const copy = copyMap(map, newId, now());
    work.update((current) => addMap(current, copy));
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
    words: 'Drop it to import maps',
    items: 'maps',
    isOwn: (text) => Boolean(readBackup(text)),
    hasItems: data.maps.length > 0,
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

  function handleAddImported(maps) {
    const after = addImported(data, maps, newId, now());
    work.update(() => after);
    clearFocusTargets();
    openEditor();
    setUndoable({
      id: newId(),
      message:
        maps.length === 1 ? 'Added 1 map.' : `Added ${maps.length} maps.`,
      importedInto: data,
      importedIds: after.maps.slice(data.maps.length).map(({ id }) => id),
    });
  }

  // Undo of a paste or an import would now take away what the other tab saved.
  // Undo of a delete only ever adds, so it can stay.
  function handleLoadSaved() {
    work.loadSaved();
    setUndoable((toast) =>
      toast?.addedIds || toast?.importedIds ? null : toast,
    );
  }

  function handleUndo() {
    const { importedInto, importedIds } = undoable;
    if (importedIds) {
      work.update((current) => undoImport(current, importedInto, importedIds));
      clearFocusTargets();
      setUndoable(null);
      return closeEditor();
    }
    const { mapId, held, addedIds, deletedFrom } = undoable;
    const undo = (item) =>
      held ? restoreStep(item, held) : deleteSteps(item, addedIds);
    work.update((current) =>
      deletedFrom
        ? restoreMap(current, deletedFrom, mapId)
        : selectMap(updateMap(current, mapId, undo, now()), mapId),
    );
    clearFocusTargets();
    // Focus goes to the step that came back.
    setNewStepId(held?.step.id ?? null);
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

  // The steps as they are now, also while the diagram waits for the visitor.
  async function handlePicture() {
    const { title, steps } = map;
    const words = steps.map(({ name, who }) => `${name} ${who}`).join(' ');
    const draw = () => {
      const drawing = layOut(steps, measureText);
      return { ...drawing, shapes: toShapes(drawing) };
    };
    const picture = await makePicture({ title, words, draw });
    if (!picture) {
      return sayFailed('The picture could not be made. Your map is unchanged.');
    }
    handleDownload(pictureName(title, TOOL_ID), picture, 'image/png');
  }

  function handleBackupFile({ status, text }) {
    const backup = status === 'ok' ? readBackup(text) : null;
    if (!backup) {
      return sayFailed(
        'That file could not be read as a backup. Nothing has changed.',
      );
    }
    if (data.maps.length === 0) {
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
      {samples && <SampleNote items="maps" own={HOME} />}
      {work.problem && (
        <SaveNotice
          toolId={saveAs}
          items="maps"
          work={{ ...work, loadSaved: handleLoadSaved }}
        />
      )}
      {ask?.backup && (
        <Notice
          key={ask.id}
          isQuestion
          takeFocus
          message={restoreQuestion(data.maps.length, ask.backup.maps.length)}
        >
          <Button variant="quiet" onClick={() => restore(ask.backup)}>
            Replace my maps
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
      Import maps
    </Button>
  );

  const instructions = (
    <AgentInstructions
      skill={skill}
      task="map a process"
      item="a process map"
      guide={GUIDE}
      onCopied={() => setDone({ id: newId(), message: 'Copied.' })}
    />
  );

  // The back button on a phone closes the editor, and this with it.
  const importPanel = importing && editorOpen && (
    <ImportPanel
      item="map"
      items="maps"
      pasteHint='Maps in the "Copy as Markdown" layout. Each one starts with a heading, then a numbered line for each step.'
      readFile={mapsFromCsv}
      readText={mapsFromText}
      dropped={importing}
      onAdd={handleAddImported}
      onCancel={handleCancelImport}
    />
  );

  if (!map) {
    return (
      <>
        <Workspace
          title={TOOL_NAME}
          notice={notice}
          editor={
            importPanel || (
              <EmptyState
                more={instructions}
                heading="Show how the work really gets done"
                text="List the steps and who does them, and the diagram draws itself. The tool asks what happens when the answer is no."
              >
                <Button onClick={handleNew}>Start your first map</Button>
                {samples ? (
                  <Button variant="quiet" onClick={handleBringBack}>
                    Bring back the sample maps
                  </Button>
                ) : (
                  <Button
                    variant="quiet"
                    to={SAMPLE}
                    onClick={() => window.scrollTo(0, 0)}
                  >
                    See it with sample maps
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

  const next = nextStep(map);
  const drawnSteps = map.steps.map((step) =>
    step.id === typingWho?.id ? { ...step, who: typingWho.who } : step,
  );

  return (
    <>
      <Workspace
        title={TOOL_NAME}
        notice={notice}
        itemsLabel="Your maps"
        backLabel="Back to your maps"
        editorOpen={editorOpen}
        onBack={closeEditor}
        items={
          <ItemList
            heading="Your maps"
            newLabel="New map"
            items={data.maps.map((item) => {
              const status = mapStatus(item);
              return {
                id: item.id,
                title: item.title,
                status,
                ready: status === STATUS.ready,
              };
            })}
            selectedId={map.id}
            onSelect={handleSelect}
            onNew={handleNew}
            menu={[
              { words: 'Import maps', onPick: handleImport },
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
              key={map.id}
              label="Map title"
              autoFocus={map.id === createdId}
              limit={TITLE_LIMIT}
              title={map.title}
              renamed={map.title !== UNTITLED}
              onRename={(title) => editMap((item) => renameMap(item, title))}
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
                    onPick: () => handleCopy(toMarkdown(map), 'map'),
                  },
                  {
                    words: 'Download CSV',
                    onPick: () =>
                      handleDownload(
                        'process-map.csv',
                        toCsv(CSV_COLUMNS, csvRows(data)),
                        'text/csv;charset=utf-8',
                      ),
                  },
                ]}
              />
              <Menu
                name="More for this map"
                choices={[
                  { words: 'Duplicate map', onPick: handleDuplicate },
                  { words: 'Delete map', once: true, onPick: handleDeleteMap },
                ]}
              />
            </>
          )
        }
        counts={importPanel ? undefined : countLabels(map)}
        bar={
          !importPanel && (
            <NextBar
              next={next}
              onNext={() => handleNextStep(next)}
              status={mapStatus(map)}
              ready={mapStatus(map) === STATUS.ready}
              counts={countLabels(map)}
              guide={GUIDE}
            />
          )
        }
        editorRef={editorRef}
        editor={
          importPanel || (
            <>
              <Fragment key={map.id}>
                {asksForReason(map) && (
                  <ReasonField
                    map={map}
                    onChange={(text) =>
                      editMap((item) => changeReason(item, text))
                    }
                  />
                )}
                <BesideSteps
                  diagram={(place) =>
                    map.steps.some(({ name }) => isFilled(name)) && (
                      <Diagram
                        title={map.title}
                        steps={drawnSteps}
                        {...place}
                        actions={
                          <Button variant="quiet" onClick={handlePicture}>
                            Download picture
                          </Button>
                        }
                      />
                    )
                  }
                >
                  <StepList
                    map={map}
                    newId={newStepId}
                    pasted={pasted[map.id]}
                    onPaste={(text) => {
                      // Undo of an import would take the text with it.
                      if (undoable?.importedIds?.includes(map.id))
                        setUndoable(null);
                      setPasted((all) => ({ ...all, [map.id]: text }));
                    }}
                    onAdd={handleAddStep}
                    onAddSeveral={handleAddSeveral}
                    onChange={handleChangeStep}
                    onMove={handleMoveStep}
                    onTypeWho={setTypingWho}
                    onDelete={handleDeleteStep}
                  />
                </BesideSteps>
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
