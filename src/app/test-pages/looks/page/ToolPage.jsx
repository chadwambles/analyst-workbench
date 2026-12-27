import { useEffect, useRef, useState } from 'react';
import { showWhole } from '../../../../lib/useWholeFocus.js';
import Toast from '../../../../components/Toast.jsx';
import { useLookWork } from '../useLookWork.js';
import DiagramPart from './DiagramPart.jsx';
import Fields from './Fields.jsx';
import FirstScreen from './FirstScreen.jsx';
import Instructions from './Instructions.jsx';
import NextLine from './NextLine.jsx';
import { Found, Highest, Result, Summary } from './Results.jsx';
import Rows from './Rows.jsx';
import Title from './Title.jsx';
import TopBar from './TopBar.jsx';
import styles from './ToolPage.module.css';

const RESULTS = {
  'risk-log': [Found, Highest],
  'vendor-scorecard': [Result, Summary],
  'process-map': [],
};

const Privacy = () => (
  <p className={styles.privacy}>Your work stays on this device</p>
);

// One tool as a document: the title, what is missing, the work, and under it what the
// tool worked out.
export default function ToolPage({ toolId, onStartAgain }) {
  const work = useLookWork(toolId);
  const { tool, item, focus, next } = work;
  const pageRef = useRef(null);
  const toastRef = useRef(null);
  const [isPasting, setIsPasting] = useState(false);
  const [showsInstructions, setShowsInstructions] = useState(false);
  // Who did the step before the visitor started typing in it: { id, who }. The lanes
  // would jump with every letter.
  const [typingWho, setTypingWho] = useState(null);

  function goToField(id, isSelected) {
    const field = pageRef.current.querySelector(`[data-field-id="${id}"]`);
    if (!field) return;
    field.focus();
    if (isSelected) field.select();
    showWhole(field);
  }

  // Each place to go to is for one time only.
  const wentTo = useRef(null);
  useEffect(() => {
    if (!focus || wentTo.current === focus.id) return;
    wentTo.current = focus.id;
    const { row, part, title } = focus;
    // The name that a new item starts with is there to type over.
    if (title) goToField(`${item.id}-title`, item.title === tool.untitled);
    else goToField(`${row ?? item.id}-${part}`);
  }, [focus, item, tool]);

  function goToNext() {
    const { add, title, row = item.id, part } = next.goTo;
    if (add) work.addRow();
    else if (title) goToField(`${item.id}-title`, true);
    else goToField(`${row}-${part}`);
  }

  const toast = (
    <div className={styles.toast}>
      <Toast ref={toastRef} toasts={work.toasts} onClose={work.closeToast} />
    </div>
  );
  const head = (
    <div className={styles.head}>
      <h1 className={styles.tool}>{tool.name}</h1>
      <p className={styles.note}>
        These are sample {tool.words.items}. Nothing you change here is saved.
      </p>
    </div>
  );
  const instructions = showsInstructions && (
    <Instructions work={work} onClose={() => setShowsInstructions(false)} />
  );

  if (!item) {
    return (
      <>
        <TopBar toolId={toolId} work={work} />
        <main ref={pageRef} className={styles.page} tabIndex={-1}>
          {head}
          <FirstScreen
            toolId={toolId}
            work={work}
            onStartAgain={onStartAgain}
            onInstructions={() => setShowsInstructions(true)}
          />
          {instructions}
          <Privacy />
        </main>
        {toast}
      </>
    );
  }

  const { words } = tool;
  // One filled button at most. A paste that is being made comes first.
  const adds = Boolean(next?.goTo.add);
  const more = [
    { words: `Duplicate ${words.item}`, onPick: work.duplicate },
    {
      words: `Delete ${words.item}`,
      onPick() {
        // From here, Tab goes to Undo.
        toastRef.current.focus();
        work.remove();
      },
    },
    {
      words: 'Agent instructions',
      onPick: () => setShowsInstructions(true),
    },
    { words: 'Read the guide', to: `/tools/${toolId}/guide` },
  ];

  return (
    <>
      <TopBar toolId={toolId} work={work} more={more} />
      <main ref={pageRef} className={styles.page} tabIndex={-1}>
        {head}
        <Title
          key={`${item.id}-title`}
          item={item}
          tool={tool}
          onRename={work.rename}
        />
        <NextLine
          work={work}
          isFilled={!isPasting}
          onGo={adds ? null : goToNext}
        />
        <Fields work={work} />
        <Rows
          key={item.id}
          toolId={toolId}
          work={work}
          isAddFilled={adds && !isPasting}
          isPasting={isPasting}
          onPasting={setIsPasting}
          onTypeWho={toolId === 'process-map' ? setTypingWho : null}
        />
        {toolId === 'process-map' && (
          <DiagramPart work={work} typingWho={typingWho} />
        )}
        {RESULTS[toolId].map((Show, index) => (
          <Show key={index} item={item} work={work} />
        ))}
        {instructions}
        <Privacy />
      </main>
      {toast}
    </>
  );
}
