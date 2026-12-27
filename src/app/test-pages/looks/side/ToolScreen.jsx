import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Toast from '../../../../components/Toast.jsx';
import { newId } from '../../../../lib/ids.js';
import { useLookWork } from '../useLookWork.js';
import AddSeveral from './AddSeveral.jsx';
import Diagram from './Diagram.jsx';
import { PHONE, placeAfter, useMedia, useOwnScreen, WIDE } from './hooks.js';
import Menu from './Menu.jsx';
import NextStep from './NextStep.jsx';
import { AboutItem, AgentPart, RowFields } from './Panels.jsx';
import Press from './Press.jsx';
import Results, { resultTabs } from './Results.jsx';
import RowList from './RowList.jsx';
import RowTable from './RowTable.jsx';
import { Dots } from './Status.jsx';
import TitleField from './TitleField.jsx';
import Tools from './Tools.jsx';
import { capital, VIEWS } from './words.js';
import styles from './ToolScreen.module.css';

const PRIVACY = 'Your work stays on this device';
const AGENT = 'Like this tool? Here are the agentic instructions.';
const ABOUT = { shows: 'about' };

const fieldAt = (owner, part) => `[data-field-id="${owner}-${part}"]`;
const buttonOf = (id) => `[data-row-button="${id}"]`;

export default function ToolScreen({ toolId, onBringBack }) {
  const work = useLookWork(toolId);
  const { tool, item, items, rows, columns, next, focus } = work;
  const { item: one, items: many, row: rowWord, rows: rowsWord } = tool.words;
  const view = VIEWS[toolId];
  const isPhone = useMedia(PHONE);
  const isWide = useMedia(WIDE);
  const own = useOwnScreen();

  // What the panel is about: { shows: 'about' | 'agent' } or { shows: 'row', id }.
  const [panel, setPanel] = useState(ABOUT);
  // On a smaller window it takes the place of every column but one, so it is closed at
  // the start.
  const [isPanelOpen, setIsPanelOpen] = useState(isWide);
  const [tabId, setTabId] = useState('rows');
  const [isPasting, setIsPasting] = useState(false);
  // Where the cursor goes once it is there: { id, selector }.
  const [aim, setAim] = useState(null);
  // Who does a step moves to a lane of its own only when the visitor is done typing.
  const [typingWho, setTypingWho] = useState(null);
  const [lastDeleted, setLastDeleted] = useState(null);
  const screenRef = useRef(null);
  const toastRef = useRef(null);
  const reached = useRef(null);
  const textBefore = useRef('');
  const scrolledTo = useRef(0);

  const chosen =
    panel.shows === 'row' ? rows.find(({ id }) => id === panel.id) : undefined;
  const shows = chosen || panel.shows === 'agent' ? panel.shows : 'about';
  // On a phone, a row and the instructions have a screen of their own.
  const isAlone = isPhone && own.isOpen && shows !== 'about';
  const go = (selector) => setAim({ id: newId(), selector });

  // The work says where the cursor belongs after something was added or came back.
  const [seenFocus, setSeenFocus] = useState(null);
  if (focus && focus.id !== seenFocus) {
    const { id, row, part, title } = focus;
    setSeenFocus(id);
    if (row) {
      setPanel({ shows: 'row', id: row });
      setTabId('rows');
    } else {
      setPanel(ABOUT);
      setTabId(part ? 'about' : 'rows');
    }
    if (!title) setIsPanelOpen(true);
    setAim({
      id,
      selector: title ? '[data-title]' : fieldAt(row ?? item.id, part),
    });
  }

  // A phone starts a screen at its top, and goes back to where the list was.
  const wasAlone = useRef(isAlone);
  useLayoutEffect(() => {
    if (wasAlone.current === isAlone) return;
    wasAlone.current = isAlone;
    window.scrollTo(0, isAlone ? 0 : scrolledTo.current);
    if (aim && reached.current !== aim.id) return;
    const target = isAlone ? '[data-heading]' : buttonOf(panel.id);
    screenRef.current.querySelector(target)?.focus({ preventScroll: true });
  }, [isAlone, aim, panel.id]);

  // The field can take a moment to come, such as on a phone, so this looks each time.
  useEffect(() => {
    if (!aim || reached.current === aim.id) return;
    const target = screenRef.current.querySelector(aim.selector);
    if (!target) return;
    reached.current = aim.id;
    target.focus();
    if (target.matches('[data-title]') && target.value === tool.untitled) {
      target.select();
    } else if (target.matches('textarea')) {
      target.setSelectionRange(target.value.length, target.value.length);
    }
    target.scrollIntoView({ block: 'nearest' });
    if (panel.shows === 'row')
      screenRef.current
        .querySelector(`[data-row="${panel.id}"]`)
        ?.scrollIntoView({ block: 'nearest' });
  });

  function showRow(id) {
    if (id !== chosen?.id) work.leave();
    setPanel({ shows: 'row', id });
  }
  function openAlone() {
    if (!own.isOpen) scrolledTo.current = window.scrollY;
    own.open();
  }
  function openRow(id, part) {
    showRow(id);
    setIsPanelOpen(true);
    if (isPhone) openAlone();
    if (part) go(fieldAt(id, part));
  }
  function walkTo(id) {
    showRow(id);
    go(buttonOf(id));
  }
  function showAbout() {
    work.leave();
    setPanel(ABOUT);
  }
  function openAgent() {
    setPanel({ shows: 'agent' });
    setIsPanelOpen(true);
    if (isPhone) openAlone();
    go('[data-heading]');
  }

  function addRow() {
    if (isPhone && !work.isFull) openAlone();
    work.addRow();
  }
  function goNext({ title, add, row, part }) {
    if (add) return addRow();
    if (row) return openRow(row, part);
    if (isPhone) own.close();
    if (title) return go('[data-title]');
    showAbout();
    setIsPanelOpen(true);
    setTabId('about');
    return go(fieldAt(item.id, part));
  }

  function deleteRow(id) {
    const place = rows.findIndex((row) => row.id === id);
    const near = rows[place + 1] ?? rows[place - 1];
    work.deleteRow(id);
    setLastDeleted('row');
    setPanel(near && !isPhone ? { shows: 'row', id: near.id } : ABOUT);
    if (isPhone) own.close();
    go(near ? buttonOf(near.id) : '[data-add]');
  }
  function startOver() {
    setPanel(ABOUT);
    setTabId('rows');
    setIsPasting(false);
  }
  function deleteItem() {
    // From here, Tab goes to Undo.
    toastRef.current.focus();
    work.remove();
    setLastDeleted('item');
    startOver();
  }

  function closePanel() {
    work.leave();
    setIsPanelOpen(false);
    go('[data-details]');
  }

  // Escape puts back what was typed first, as it does on the site. The next one goes
  // back to the row.
  function pressKeyInPanel(event) {
    if (event.key !== 'Escape' || event.defaultPrevented || isPhone) return;
    const { target } = event;
    if (target.matches('textarea') && target.value !== textBefore.current)
      return;
    if (chosen) go(buttonOf(chosen.id));
  }
  const watchPanel = {
    onKeyDown: pressKeyInPanel,
    onFocus({ target }) {
      textBefore.current = target.value;
      const isWho = chosen && target.dataset.fieldId === `${chosen.id}-who`;
      setTypingWho(isWho ? { id: chosen.id, who: target.value } : null);
    },
    onBlur({ target, currentTarget, relatedTarget }) {
      // Another window has the focus now, and this field gets it back.
      if (document.activeElement === target) return;
      setTypingWho(null);
      if (!currentTarget.contains(relatedTarget)) work.leave();
    },
  };

  const toast = (
    <div className={styles.toast} data-high={next ? 'true' : undefined}>
      <Toast
        ref={toastRef}
        toasts={work.toasts.map((message) => ({
          ...message,
          onAction() {
            // A row that comes back on a phone is on its own screen.
            if (isPhone && lastDeleted === 'row') openAlone();
            message.onAction();
          },
        }))}
        onClose={work.closeToast}
      />
    </div>
  );

  const files = [
    ['Import', `Import ${many}`],
    ['Backup', 'Download backup'],
    ['Restore', 'Restore backup'],
  ].map(([id, words], index) => ({
    id,
    words,
    startsGroup: index === 0,
    onPress: () => work.notHere(words),
  }));

  const strip = !isPhone && <Tools current={toolId} />;
  const top = (
    <p className={styles.note}>
      <span className={styles.tool} role="heading" aria-level="1">
        {tool.name}
      </span>{' '}
      These are sample {many}. Nothing you change here is saved.
    </p>
  );

  if (!item) {
    return (
      <>
        {strip}
        <main ref={screenRef} className={styles.screen} tabIndex={-1}>
          {isPhone && (
            <div className={styles.phoneBar}>
              <Tools current={toolId} isPhone />
            </div>
          )}
          <div className={styles.start}>
            {top}
            {shows === 'agent' ? (
              <>
                <h2 className={styles.title} data-heading tabIndex={-1}>
                  {AGENT}
                </h2>
                <AgentPart {...{ toolId, work }} item={view.agentItem} />
                <Press className={styles.outdent} onClick={showAbout}>
                  Back
                </Press>
              </>
            ) : (
              <>
                <h2 className={styles.title}>{view.empty.heading}</h2>
                <p>{view.empty.text}</p>
                <Press filled onClick={work.create}>
                  Start your first {one}
                </Press>
                <div className={styles.startButtons}>
                  <Press onClick={onBringBack}>
                    Bring back the sample {many}
                  </Press>
                  {files
                    .filter(({ id }) => id !== 'Backup')
                    .map(({ id, words, onPress }) => (
                      <Press key={id} onClick={onPress}>
                        {words}
                      </Press>
                    ))}
                  <Press onClick={() => setPanel({ shows: 'agent' })}>
                    Agent instructions
                  </Press>
                </div>
              </>
            )}
            <p className={styles.quiet}>{PRIVACY}</p>
          </div>
          {toast}
        </main>
      </>
    );
  }

  const isEmpty = rows.length === 0;
  const addIsNext = isEmpty && Boolean(next?.goTo.add);
  const hasDrawing =
    view.hasDiagram && item.steps.some(({ name }) => name.trim());
  const tabs = [
    { id: 'rows', name: tool.heading },
    ...resultTabs(toolId, item),
    ...(isPhone && hasDrawing ? [{ id: 'diagram', name: 'Diagram' }] : []),
    ...(isPhone ? [{ id: 'about', name: 'Details' }] : []),
  ];
  const tab = tabs.find(({ id }) => id === tabId) ?? tabs[0];

  function walkTabs(event) {
    const place = placeAfter(event.key, tabs.indexOf(tab), tabs.length, [
      'ArrowLeft',
      'ArrowRight',
    ]);
    if (place === null) return;
    event.preventDefault();
    setTabId(tabs[place].id);
    event.currentTarget.children[place].focus();
  }

  const itemsMenu = (
    <Menu
      words={`${items.length} ${items.length === 1 ? one : many}`}
      name={`Your ${many}, ${items.length}`}
      entries={[
        ...items.map(({ id, title, status, ready }) => ({
          id,
          words: title,
          status,
          isReady: ready,
          isOwn: true,
          isCurrent: id === item.id,
          onPress() {
            work.leave();
            work.select(id);
            startOver();
          },
        })),
        ...files,
      ]}
    />
  );
  const actions = (
    <>
      <Menu
        words="Export"
        side="right"
        entries={['Copy as Markdown', 'Download CSV'].map((words) => ({
          id: words,
          words,
          onPress: () => work.notHere(words),
        }))}
      />
      <Menu
        words={<Dots />}
        name={`More for this ${one}`}
        side="right"
        entries={[
          {
            id: 'duplicate',
            words: `Duplicate ${one}`,
            onPress() {
              startOver();
              work.duplicate();
            },
          },
          { id: 'delete', words: `Delete ${one}`, onPress: deleteItem },
          {
            id: 'agent',
            words: 'Agent instructions',
            startsGroup: true,
            onPress: openAgent,
          },
        ]}
      />
    </>
  );

  const heading =
    shows === 'row'
      ? `${capital(rowWord)} ${chosen.number}`
      : shows === 'agent'
        ? AGENT
        : `This ${one}`;
  const nextStep = (
    <NextStep
      work={work}
      inTable={addIsNext && !isAlone && tab.id === 'rows'}
      onGo={goNext}
    />
  );
  const inside = (
    <>
      {shows === 'row' && (
        <RowFields
          key={chosen.id}
          work={work}
          row={chosen}
          isWide={view.hasDiagram && !isPhone}
          onDelete={deleteRow}
        />
      )}
      {shows === 'about' && (
        <AboutItem
          key={item.id}
          toolId={toolId}
          work={work}
          hideCounts={view.hasDiagram}
        />
      )}
      {shows === 'agent' && (
        <AgentPart {...{ toolId, work }} item={view.agentItem} />
      )}
    </>
  );
  const diagram = (close) => (
    <Diagram
      key={item.id}
      title={item.title}
      steps={item.steps.map((step) =>
        step.id === typingWho?.id ? { ...step, who: typingWho.who } : step,
      )}
      chosenId={chosen?.id}
      onPicture={() => work.notHere('Download picture')}
      close={close}
    />
  );

  if (isAlone) {
    return (
      <main ref={screenRef} className={styles.screen} tabIndex={-1}>
        <div className={styles.phoneBar}>
          <Press onClick={own.close}>
            Back to {shows === 'row' ? rowsWord : `your ${one}`}
          </Press>
        </div>
        <section
          className={styles.alone}
          aria-labelledby="side-panel"
          {...watchPanel}
        >
          <h2
            id="side-panel"
            className={styles.heading}
            data-heading
            tabIndex={-1}
          >
            {heading}
          </h2>
          {inside}
        </section>
        {shows === 'row' && (
          <div className={styles.foot} data-next={next ? 'true' : undefined}>
            {nextStep}
          </div>
        )}
        {toast}
      </main>
    );
  }

  const layout = view
    .columns(rows, isWide && !isPanelOpen, columns)
    .filter(({ part }) => isWide || !isPanelOpen || part === view.main);
  const closeButton = <Press onClick={closePanel}>Close</Press>;
  const table = (
    <>
      {isEmpty ? (
        <div className={styles.empty}>
          {tool.hints.map((hint) => (
            <p key={hint}>{hint}</p>
          ))}
        </div>
      ) : isPhone ? (
        <RowList work={work} inShort={view.inShort} onChoose={openRow} />
      ) : (
        <RowTable
          work={work}
          layout={layout}
          chosenId={chosen?.id}
          onChoose={openRow}
          onType={openRow}
          onEnter={(id) => openRow(id, columns[0].part)}
          onWalk={walkTo}
        />
      )}
      <div className={styles.add}>
        <Press data-add filled={addIsNext} onClick={addRow}>
          Add a {rowWord}
        </Press>
        <Press
          data-several
          aria-expanded={isPasting}
          onClick={() => setIsPasting(true)}
        >
          Add several at once
        </Press>
      </div>
      {isPasting && (
        <AddSeveral
          items={rowsWord}
          hint={tool.pasteHint}
          onAdd={work.addSeveral}
          onClose={() => {
            setIsPasting(false);
            go('[data-several]');
          }}
        />
      )}
      {view.hasDiagram && !isPhone && (
        <p className={styles.quiet}>
          {work.counts
            .map(({ count, words }) => `${count} ${words}`)
            .join('    ')}
        </p>
      )}
    </>
  );

  return (
    <>
      {strip}
      <main ref={screenRef} className={styles.screen} tabIndex={-1}>
        {isPhone && (
          <div className={styles.phoneBar}>
            <Tools current={toolId} isPhone />
            <span className={styles.gap} />
            {actions}
          </div>
        )}
        <header className={styles.bar}>
          <div className={styles.titleBox}>
            {top}
            <div className={styles.titleLine}>
              <TitleField
                key={item.id}
                label={tool.titleLabel}
                title={item.title}
                isRenamed={item.title !== tool.untitled}
                limit={tool.titleLimit}
                onRename={work.rename}
              />
              <div className={styles.itemButtons}>
                {itemsMenu}
                <Press
                  onClick={() => {
                    startOver();
                    work.create();
                  }}
                >
                  New {one}
                </Press>
              </div>
            </div>
          </div>
          {!isPhone && (
            <div className={styles.actions}>
              {actions}
              {!isPanelOpen && (
                <Press data-details onClick={() => setIsPanelOpen(true)}>
                  {view.hasDiagram ? 'Diagram and details' : 'Details'}
                </Press>
              )}
            </div>
          )}
        </header>

        <div className={styles.body}>
          <div className={styles.work}>
            {tabs.length > 1 ? (
              <div
                role="tablist"
                aria-label={`Parts of this ${one}`}
                className={styles.tabs}
                onKeyDown={walkTabs}
              >
                {tabs.map(({ id, name }) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    id={`side-tab-${id}`}
                    aria-controls="side-tab-panel"
                    aria-selected={id === tab.id}
                    tabIndex={id === tab.id ? 0 : -1}
                    className={styles.tab}
                    onClick={() => setTabId(id)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            ) : (
              <h2 id="side-tab-rows" className={styles.onlyHeading}>
                {tool.heading}
              </h2>
            )}
            <div
              key={`${item.id}-${tab.id}`}
              id="side-tab-panel"
              role={tabs.length > 1 ? 'tabpanel' : undefined}
              aria-labelledby={`side-tab-${tab.id}`}
              className={styles.scroll}
            >
              {tab.id === 'rows' && table}
              {tab.id === 'diagram' && diagram()}
              {tab.id === 'about' && (
                <div className={styles.aboutTab} {...watchPanel}>
                  <AboutItem toolId={toolId} work={work} />
                </div>
              )}
              {!['rows', 'diagram', 'about'].includes(tab.id) && (
                <Results
                  toolId={toolId}
                  tabId={tab.id}
                  work={work}
                  isPhone={isPhone}
                />
              )}
            </div>
            {(isPhone || !isPanelOpen) && (
              <div
                className={styles.foot}
                data-next={next ? 'true' : undefined}
              >
                {nextStep}
                {!isPhone && <p className={styles.quiet}>{PRIVACY}</p>}
              </div>
            )}
            {isPhone && <p className={styles.privacy}>{PRIVACY}</p>}
            {!isPhone && toast}
          </div>

          {!isPhone && isPanelOpen && (
            <aside
              className={`${styles.panel} ${view.hasDiagram ? styles.wide : ''}`}
              aria-labelledby="side-panel"
              data-tinted
              {...watchPanel}
            >
              {hasDrawing && diagram(closeButton)}
              <div className={hasDrawing ? styles.under : styles.whole}>
                <div className={styles.panelTop}>
                  <h2
                    id="side-panel"
                    className={styles.heading}
                    data-heading
                    tabIndex={-1}
                  >
                    {heading}
                  </h2>
                  {shows !== 'about' && (
                    <Press onClick={showAbout}>This {one}</Press>
                  )}
                  {!hasDrawing && closeButton}
                </div>
                <div
                  key={chosen?.id ?? `${item.id}-${shows}`}
                  className={styles.inside}
                >
                  {inside}
                </div>
              </div>
              <div className={styles.panelFoot}>
                {nextStep}
                <p className={styles.quiet}>{PRIVACY}</p>
              </div>
            </aside>
          )}
        </div>
        {isPhone && toast}
        <p id="side-keys" hidden>
          Up and Down move between the {rowsWord}. Enter goes to the fields, and
          Escape comes back.
        </p>
      </main>
    </>
  );
}
