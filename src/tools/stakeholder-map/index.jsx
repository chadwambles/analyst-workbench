import { Fragment, useCallback, useId, useRef, useState } from 'react';
import AgentInstructions from '../../components/AgentInstructions.jsx';
import Button from '../../components/Button.jsx';
import Callout from '../../components/Callout.jsx';
import CountBar from '../../components/CountBar.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import FileButton from '../../components/FileButton.jsx';
import ImportPanel from '../../components/ImportPanel.jsx';
import ItemList from '../../components/ItemList.jsx';
import Notice from '../../components/Notice.jsx';
import Panel from '../../components/Panel.jsx';
import SampleNote from '../../components/SampleNote.jsx';
import SaveNotice from '../../components/SaveNotice.jsx';
import TitleField from '../../components/TitleField.jsx';
import Toast from '../../components/Toast.jsx';
import Workspace from '../../components/Workspace.jsx';
import { copyText, downloadFile, toCsv } from '../../lib/export.js';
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
  toSharedMap,
} from './exports.js';
import { mapsFromCsv, mapsFromText } from './import.js';
import styles from './index.module.css';
import {
  addPerson,
  asksForReason,
  canRestoreResult,
  changeReason,
  clearResult,
  countLabels,
  addImported,
  addMap,
  copyMap,
  createMap,
  CSV_COLUMNS,
  deleteMap,
  deletePeople,
  EMPTY,
  isSameWork,
  isSavedWork,
  labelOf,
  isFull,
  nextStep,
  renameMap,
  restoreMap,
  restorePerson,
  restoreResult,
  selectMap,
  STATUS,
  pickPeople,
  mapStatus,
  TITLE_LIMIT,
  undoImport,
  UNTITLED,
  updatePerson,
  updateMap,
} from './logic.js';
import OldResults from './OldResults.jsx';
import PeopleGrid from './PeopleGrid.jsx';
import PersonList from './PersonList.jsx';
import ReasonField from './ReasonField.jsx';
import { isFilled } from './values.js';
import { addSeveral } from './paste.js';
import skill from './SKILL.md?raw';

const TOOL_ID = 'stakeholder-map';
const TOOL_NAME = 'Stakeholder map';
const HOME = `/tools/${TOOL_ID}`;
const GUIDE = `${HOME}/guide`;
const SAMPLE = `${HOME}/sample`;
const isSameText = (a, b) => a.trim() === b.trim();
const now = () => new Date().toISOString();

// saveAs and samples are only for the page with sample maps.
export default function StakeholderMap({ saveAs = TOOL_ID, samples }) {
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
  // The person just added, so its name is ready to type in.
  const [newPersonId, setNewPersonId] = useState(null);

  // Whether the import panel is where the editor goes.
  const [importing, setImporting] = useState(false);

  // The last delete, paste, import or cleared result, while it can be undone:
  // { id, message, mapId, held, addedIds, cleared, deletedFrom, importedInto,
  // importedIds }. held is a deleted person, as { person, index }. cleared is
  // { id, result, found }. deletedFrom is the work from before a map was deleted,
  // and importedInto from before an import.
  const [undoable, setUndoable] = useState(null);
  const toastRef = useRef(null);
  const editorRef = useRef(null);
  const shareId = useId();
  // What just happened, with nothing to undo: { id, message }.
  const [done, setDone] = useState(null);
  const closeToast = useCallback((id) => {
    const keepOthers = (toast) => (toast?.id === id ? null : toast);
    setUndoable(keepOthers);
    setDone(keepOthers);
  }, []);
  // An export that failed, or a backup to ask about: { id, message, backup }.
  const [ask, setAsk] = useState(null);
  // What is in the boxes for adding several people, by map. A box without
  // text here is closed.
  const [pasted, setPasted] = useState({});
  // R3. Beliefs that changed after they had a result, by person:
  // { before, hasLeft }. before is the belief that the result is about, and
  // hasLeft is whether the visitor has left the field since.
  const [oldBeliefs, setOldBeliefs] = useState({});

  const map =
    data.maps.find(({ id }) => id === data.selectedId) ?? data.maps[0];

  // Work from another tab may no longer have the map of a deleted person, or may
  // still have a deleted map. A full map has no room for a person to come back to.
  const changed = data.maps.find(({ id }) => id === undoable?.mapId);
  function canStillUndo({ held, cleared, deletedFrom, importedIds }) {
    if (importedIds) return true;
    if (deletedFrom) return !changed;
    if (!changed || (held && isFull(changed))) return false;
    return !cleared || canRestoreResult(changed, cleared);
  }
  const canUndo = undoable && canStillUndo(undoable);

  function clearFocusTargets() {
    setCreatedId(null);
    setNewPersonId(null);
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
    // Taking a paste or an import back would now lose what was just typed.
    const { addedIds, importedIds } = undoable ?? {};
    if (!addedIds && !importedIds?.includes(map.id)) return;
    const typed = (item) =>
      JSON.stringify(importedIds ? item : pickPeople(item, addedIds));
    if (typed(change(map)) !== typed(map)) setUndoable(null);
  }

  const focusField = (fieldId) =>
    editorRef.current.querySelector(`[data-field-id="${fieldId}"]`).focus();

  function handleAddPerson() {
    const id = newId();
    editMap((item) => addPerson(item, id));
    setNewPersonId(id);
  }

  // Goes to the field, or adds a person.
  function handleNextStep({ fieldId }) {
    if (!fieldId) return handleAddPerson();
    focusField(fieldId);
  }

  function handleChangePerson(id, part, value) {
    const person = map.people.find((one) => one.id === id);
    const { belief, result } = person;
    if (part === 'belief' && result && isFilled(belief)) {
      setOldBeliefs((all) => {
        const before = all[id]?.before ?? belief;
        // While the question shows, it stays. Otherwise it waits until the
        // visitor leaves the field.
        const isShown = all[id]?.hasLeft && !isSameText(belief, before);
        return { ...all, [id]: { before, hasLeft: isShown } };
      });
    }
    if (part === 'result') forgetOldBelief(id);
    // A cleared result can't come back over a newer one.
    const isNewer = part === 'result' || part === 'found';
    if (isNewer && undoable?.cleared?.id === id) setUndoable(null);
    editMap((item) => updatePerson(item, id, part, value));
  }

  const handleLeaveBelief = (id) =>
    setOldBeliefs((all) =>
      all[id] ? { ...all, [id]: { ...all[id], hasLeft: true } } : all,
    );

  const forgetOldBelief = (id) =>
    setOldBeliefs((all) => ({ ...all, [id]: undefined }));

  // The pressed button is about to go, so focus moves to the result.
  function handleKeepResult(id) {
    focusField(`${id}-result`);
    forgetOldBelief(id);
  }

  function handleClearResult(id) {
    const { result, found } = map.people.find((one) => one.id === id);
    focusField(`${id}-result`);
    editMap((item) => clearResult(item, id));
    setUndoable({
      id: newId(),
      message: 'Cleared.',
      mapId: map.id,
      cleared: { id, result, found },
    });
  }

  // Returns a problem in words, or null.
  function handleAddSeveral(text) {
    const { problem, map: after, ids, message } = addSeveral(map, text, newId);
    if (problem) return problem;
    editMap(() => after);
    setUndoable({
      id: newId(),
      message,
      mapId: map.id,
      addedIds: ids,
    });
    return null;
  }

  function handleDeletePerson(id) {
    const index = map.people.findIndex((person) => person.id === id);
    editMap((item) => deletePeople(item, [id]));
    setUndoable({
      id: newId(),
      message: 'Deleted.',
      mapId: map.id,
      held: { person: map.people[index], index },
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

  function handleBringBack(event) {
    // The pressed button is about to go.
    event.currentTarget.closest('main').focus({ preventScroll: true });
    setUndoable(null);
    setOldBeliefs({});
    work.update(() => samples);
  }

  function handleImport() {
    clearFocusTargets();
    setImporting(true);
    openEditor();
  }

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
  // Undo of a delete only ever adds, so it can stay. The results may be new ones.
  function handleLoadSaved() {
    work.loadSaved();
    setOldBeliefs({});
    setUndoable((toast) =>
      toast?.addedIds || toast?.importedIds || toast?.cleared ? null : toast,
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
    const { mapId, held, addedIds, cleared, deletedFrom } = undoable;
    const undo = (item) => {
      if (cleared) return restoreResult(item, cleared);
      return held ? restorePerson(item, held) : deletePeople(item, addedIds);
    };
    work.update((current) =>
      deletedFrom
        ? restoreMap(current, deletedFrom, mapId)
        : selectMap(updateMap(current, mapId, undo, now()), mapId),
    );
    clearFocusTargets();
    // Focus goes to the person that came back.
    setNewPersonId(held?.person.id ?? null);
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
    if (data.maps.length === 0) {
      // The pressed button is about to go.
      document.querySelector('main').focus({ preventScroll: true });
      return restore(backup);
    }
    setAsk({ id: newId(), backup });
  }

  function restore(backup) {
    work.update(() => backup);
    setOldBeliefs({});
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
          takeFocus
          message={restoreQuestion(data.maps.length, ask.backup.maps.length)}
        >
          <Button variant="white" onClick={() => restore(ask.backup)}>
            Replace my maps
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
      Import maps
    </Button>
  );

  const instructions = (
    <AgentInstructions
      skill={skill}
      task="map stakeholders"
      item="a stakeholder map"
      guide={GUIDE}
      onCopied={() => setDone({ id: newId(), message: 'Copied.' })}
    />
  );

  // The back button on a phone closes the editor, and this with it.
  const importPanel = importing && editorOpen && (
    <ImportPanel
      item="map"
      items="maps"
      pasteHint='Maps in the "Copy as Markdown" layout. Each one starts with a heading, then a line for each person.'
      readFile={mapsFromCsv}
      readText={mapsFromText}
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
                heading="Find out what people really think"
                more={instructions}
                text="Stakeholders are the people your work touches. Place them by influence and interest, and write down what you believe about them and how to check it."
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
  const withOldResult = map.people
    .map((person, index) => ({ ...person, label: labelOf(person, index) }))
    .filter(({ id, result, belief }) => {
      const { before, hasLeft } = oldBeliefs[id] ?? {};
      return hasLeft && result && !isSameText(belief, before);
    });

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
              footer={<CountBar counts={countLabels(map)} guide={GUIDE} />}
            >
              <div ref={editorRef} className={styles.editor}>
                <Fragment key={map.id}>
                  <div className={styles.top}>
                    <div className={styles.title}>
                      <TitleField
                        label="Map title"
                        autoFocus={map.id === createdId}
                        limit={TITLE_LIMIT}
                        title={map.title}
                        renamed={map.title !== UNTITLED}
                        onRename={(title) =>
                          editMap((item) => renameMap(item, title))
                        }
                      />
                    </div>
                    <div className={styles.actions}>
                      <Button
                        variant="quiet"
                        onClick={() => handleCopy(toMarkdown(map), 'map')}
                      >
                        Copy as Markdown
                      </Button>
                      <Button
                        variant="quiet"
                        onClick={() =>
                          handleDownload(
                            'stakeholder-map.csv',
                            toCsv(CSV_COLUMNS, csvRows(data)),
                            'text/csv;charset=utf-8',
                          )
                        }
                      >
                        Download CSV
                      </Button>
                    </div>
                  </div>
                  {asksForReason(map) && (
                    <ReasonField
                      map={map}
                      onChange={(text) =>
                        editMap((item) => changeReason(item, text))
                      }
                    />
                  )}
                  <PersonList
                    map={map}
                    newId={newPersonId}
                    pasted={pasted[map.id]}
                    onPaste={(text) => {
                      // Undo of an import would take the text with it.
                      if (undoable?.importedIds?.includes(map.id))
                        setUndoable(null);
                      setPasted((all) => ({ ...all, [map.id]: text }));
                    }}
                    onAdd={handleAddPerson}
                    onAddSeveral={handleAddSeveral}
                    onChange={handleChangePerson}
                    onLeaveBelief={handleLeaveBelief}
                    onDelete={handleDeletePerson}
                  />
                  <OldResults
                    people={withOldResult}
                    onClear={handleClearResult}
                    onKeep={handleKeepResult}
                  />
                  {next && (
                    <Callout
                      label="What is missing"
                      message={next.message}
                      action={next.action}
                      onAction={() => handleNextStep(next)}
                    />
                  )}
                  {map.people.some(({ name }) => isFilled(name)) && (
                    <PeopleGrid map={map}>
                      <Button
                        variant="quiet"
                        aria-describedby={shareId}
                        onClick={() => handleCopy(toSharedMap(map), 'map')}
                      >
                        Copy the map
                      </Button>
                      <p id={shareId} className={styles.hint}>
                        For your team. Leaves out what you believe about people.
                        The other exports include it.
                      </p>
                    </PeopleGrid>
                  )}
                </Fragment>
                <div className={styles.actions}>
                  <Button variant="quiet" onClick={handleDuplicate}>
                    Duplicate map
                  </Button>
                  <Button variant="quiet" once onClick={handleDeleteMap}>
                    Delete map
                  </Button>
                </div>
                {instructions}
              </div>
            </Panel>
          )
        }
      />
      {toast}
    </>
  );
}
