import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { newId } from '../../../../lib/ids.js';
import { useAfterPress } from '../../../../lib/useAfterPress.js';
import About from './About.jsx';
import styles from './Editor.module.css';
import { LabeledField } from './Field.jsx';
import { Arrow } from './Marks.jsx';
import Menu from './Menu.jsx';
import NextBar from './NextBar.jsx';
import parts from './parts.module.css';
import Results, { Instructions } from './Results.jsx';
import Rows from './Rows.jsx';
import Title from './Title.jsx';
import { useIsNarrow, useIsPhone } from './useIsPhone.js';
import { putCursor, reveal, useUnfold } from './useUnfold.js';
import { toolWords } from './words.js';

// The open item: its title, its rows, what the tool worked out, and the bar with
// what is next. focus: see useLookWork. isShown: on a phone, whether it covers the
// list.
export default function Editor({
  work,
  toolId,
  focus,
  isShown,
  footRef,
  drawerButton,
  isDrawer,
  onDrawer,
  onBack,
  onDelete,
}) {
  const { tool, item, fields, notHere } = work;
  const { words } = tool;
  const isPhone = useIsPhone();
  const isNarrow = useIsNarrow();
  const editorRef = useRef(null);
  const listRef = useRef(null);
  const nowhere = useRef(null);
  const afterPress = useAfterPress(nowhere);
  const unfold = useUnfold(listRef, focus);
  // A field that the bar at the bottom leads to: { part, id }.
  const [asked, setAsked] = useState(null);
  const [typing, setTyping] = useState(null);
  const [hasInstructions, setHasInstructions] = useState(false);
  const hasAbout = Boolean(tool.fieldsHeading);

  const find = (id) =>
    editorRef.current.querySelector(`[data-field-id="${id}"]`);
  const findTitle = () => editorRef.current.querySelector('[data-title]');

  // After something was added or brought back, once it is on the page.
  useLayoutEffect(() => {
    if (!focus || (isPhone && !isShown)) return;
    const { row, part, title } = focus;
    const field = title
      ? editorRef.current.querySelector('[data-title]')
      : editorRef.current.querySelector(
          `[data-field-id="${row ?? item.id}-${part}"]`,
        );
    if (!field) return;
    putCursor(field);
    // The name that a new item starts with is there to type over.
    if (title) field.select();
    reveal(field.closest('[data-row]'));
    reveal(field);
    // Only for a new request. Typing in the title must not select it again.
  }, [focus, isPhone, isShown, item.id]);

  function go({ row, part, title, add }) {
    if (add) return work.addRow();
    if (title) {
      reveal(findTitle());
      return putCursor(findTitle());
    }
    if (row) {
      unfold.openRow(row, part, { isWhole: true });
      return undefined;
    }
    flushSync(() => setAsked({ part, id: newId() }));
    putCursor(find(`${item.id}-${part}`));
    return reveal(find(`${item.id}-${part}`));
  }

  function showInstructions() {
    flushSync(() => setHasInstructions(true));
    const section = document.getElementById('unfold-instructions');
    section.focus({ preventScroll: true });
    reveal(section);
  }

  return (
    <>
      <div ref={editorRef} className={styles.editor}>
        <p className={`${parts.small} ${styles.note}`}>
          These are sample {words.items}. Nothing you change here is saved.
        </p>
        <div className={styles.top}>
          {isPhone && (
            <button
              type="button"
              className={`${parts.button} ${styles.lead}`}
              onClick={onBack}
            >
              <span className={styles.backArrow}>
                <Arrow />
              </span>
              Your {words.items}
            </button>
          )}
          {isNarrow && !isPhone && (
            <button
              ref={drawerButton}
              type="button"
              className={`${parts.button} ${styles.lead}`}
              aria-expanded={isDrawer}
              onClick={onDrawer}
            >
              Your {words.items}
            </button>
          )}
          <div className={styles.title}>
            <Title
              label={tool.titleLabel}
              title={item.title}
              untitled={tool.untitled}
              limit={tool.titleLimit}
              onRename={work.rename}
            />
          </div>
          <Menu
            choices={[
              {
                words: 'Copy as Markdown',
                onPick: () => notHere('Copy as Markdown'),
              },
              { words: 'Download CSV', onPick: () => notHere('Download CSV') },
            ]}
          >
            Export
          </Menu>
          <Menu
            name={`More for this ${words.item}`}
            choices={[
              { words: `Duplicate ${words.item}`, onPick: work.duplicate },
              { words: `Delete ${words.item}`, onPick: onDelete },
              { words: 'Agent instructions', onPick: showInstructions },
            ]}
          >
            ...
          </Menu>
        </div>
        {hasAbout && (
          <About
            work={work}
            focus={focus?.part && !focus.row ? focus : null}
            asked={asked}
          />
        )}
        {!hasAbout &&
          fields.map((field) => (
            <div key={field.part} data-fields>
              <LabeledField
                fieldId={`${item.id}-${field.part}`}
                className={styles.lone}
                cell={field}
                onChange={(value) => work.changeField(field.part, value)}
              />
            </div>
          ))}
        <div
          // Who does a step names the lanes of the diagram, so it waits until the
          // visitor has left that field.
          onFocus={({ target }) => {
            const [, id] = target.dataset.fieldId?.match(/^(.*)-who$/) ?? [];
            if (id) setTyping({ id, who: target.value });
          }}
          onBlur={({ target }) => {
            if (!target.dataset.fieldId?.endsWith('-who')) return;
            afterPress(() => {
              if (document.activeElement !== target) setTyping(null);
            });
          }}
        >
          <Rows
            work={work}
            toolId={toolId}
            unfold={unfold}
            listRef={listRef}
            isPhone={isPhone}
          />
        </div>
        <Results work={work} toolId={toolId} typing={typing} />
        {hasInstructions && (
          <Instructions
            task={tool.skillTask}
            item={toolWords[toolId].skillItem}
            notHere={notHere}
          />
        )}
        <p className={`${parts.small} ${styles.privacy}`}>
          Your work stays on this device
        </p>
      </div>
      <NextBar ref={footRef} work={work} toolId={toolId} onGo={go} />
    </>
  );
}
