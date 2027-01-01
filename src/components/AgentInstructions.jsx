import { useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { copyText, downloadFile } from '../lib/export.js';
import { readSkill } from '../lib/skill.js';
import { toZip } from '../lib/zip.js';
import Sign from './Sign.jsx';
import styles from './AgentInstructions.module.css';
import Button from './Button.jsx';
import Notice from './Notice.jsx';

// A closed row that opens to a tool's instructions for an AI agent.
//
// skill: the text of the tool's SKILL.md. Both buttons use it.
// task: what the tool does, such as "write stories".
// item: what the agent will be asked for, such as "a story".
// before: a line above the buttons. useOnce: the line under the first one, when that isn't
// for any AI.
// guide: the address of the tool's guide, which says how to add a skill.
// onCopied: called when the text is on the clipboard.
export default function AgentInstructions({
  skill,
  task,
  item,
  before,
  useOnce = 'Use it once. Paste it into any AI chat.',
  guide,
  onCopied,
}) {
  const [problem, setProblem] = useState(null);
  const textRef = useRef(null);
  const copyId = useId();
  const downloadId = useId();
  const { name, instructions } = readSkill(skill);

  async function handleCopy() {
    const { status } = await copyText(instructions);
    if (status === 'ok') {
      setProblem(null);
      return onCopied();
    }
    setProblem(
      'Your browser blocked copying. The text is selected, so you can copy it yourself.',
    );
    textRef.current.focus();
    textRef.current.select();
  }

  function handleDownload() {
    const zip = toZip([{ path: `${name}/SKILL.md`, text: skill }]);
    const { status } = downloadFile(`${name}.zip`, zip, 'application/zip');
    setProblem(
      status === 'ok' ? null : 'The download could not be started. Try again.',
    );
  }

  return (
    <details className={styles.row}>
      <summary className={styles.summary}>
        <Sign name="arrow" />
        Like this tool? Here are the agentic instructions.
      </summary>
      <div className={styles.body}>
        <p>Teach your own AI agent to {task} the way this tool does.</p>
        {before && <p>{before}</p>}
        <div className={styles.choices}>
          <div className={styles.choice}>
            <Button
              variant="quiet"
              aria-describedby={copyId}
              onClick={handleCopy}
            >
              Copy instructions
            </Button>
            <p id={copyId} className={styles.hint}>
              {useOnce}
            </p>
          </div>
          <div className={styles.choice}>
            <Button
              variant="quiet"
              aria-describedby={downloadId}
              onClick={handleDownload}
            >
              Download skill
            </Button>
            <p id={downloadId} className={styles.hint}>
              Keep it. Add it to an agent that supports skills, and it is there
              whenever you ask for {item}.
            </p>
            {guide && (
              <Link to={`${guide}#how-to-add-a-skill`} className={styles.link}>
                How to add a skill
              </Link>
            )}
          </div>
        </div>
        {problem && <Notice message={problem} />}
        <textarea
          ref={textRef}
          className={styles.text}
          aria-label="Agent instructions"
          readOnly
          rows={12}
          value={instructions}
        />
      </div>
    </details>
  );
}
