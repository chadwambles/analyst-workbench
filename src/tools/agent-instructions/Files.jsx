import { useId } from 'react';
import Button from '../../components/Button.jsx';
import CodeBox from '../../components/CodeBox.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { toZip } from '../../lib/zip.js';
import styles from './AgentInstructions.module.css';
import { sheet } from './logic.js';
import {
  agentsFile,
  canMake,
  changedIn,
  hasUnseen,
  instructions,
  skillFile,
} from './make.js';

// R12: the three forms.
export default function Files({ item, copy, download }) {
  const skillId = useId();
  const agentsId = useId();
  const isReady = canMake(item);
  const status = sheet.status(item);
  const text = instructions(item);
  return (
    <ResultBox
      heading="Your files"
      place="files"
      hint={
        isReady
          ? undefined
          : `Not yet. First: ${status[0].toLowerCase()}${status.slice(1)}.`
      }
    >
      <CodeBox
        wraps
        heading="The instructions"
        about={`For any chat or agent.${hasUnseen(item) ? ' Your texts have signs that nobody can see. They are left out of these files.' : ''}`}
        action="Copy the instructions"
        text={text}
        onCopy={() => copy(text, 'text')}
      />
      <div className={styles.files}>
        <div>
          <Button
            variant="quiet"
            disabled={!isReady}
            aria-describedby={skillId}
            onClick={() =>
              download(
                `${item.name}.zip`,
                toZip([
                  { path: `${item.name}/SKILL.md`, text: skillFile(item) },
                ]),
                'application/zip',
              )
            }
          >
            Download SKILL.md
          </Button>
          <div id={skillId} className={styles.about}>
            <p>
              {isReady ? `A zip with the folder ${item.name}. ` : ''}For agents
              that support skills.
            </p>
            {isReady && changedIn(item).map((line) => <p key={line}>{line}</p>)}
          </div>
        </div>
        <div>
          <Button
            variant="quiet"
            disabled={!isReady}
            aria-describedby={agentsId}
            onClick={() =>
              download(
                'AGENTS.md',
                agentsFile(item),
                'text/markdown;charset=utf-8',
              )
            }
          >
            Download AGENTS.md
          </Button>
          <div id={agentsId} className={styles.about}>
            <p>
              For agents that work in a folder, mostly for code. Most of them
              read it at the start of each session, also when the work is about
              something else, so keep it short. Some read another file instead,
              if there is one.
            </p>
            <p>
              Does that folder already have an AGENTS.md? Add this to it, and
              don&apos;t replace it.
            </p>
          </div>
        </div>
      </div>
      <p className={styles.lock}>
        Instructions are not a lock. What an agent must not be able to do
        belongs in its permissions.
      </p>
    </ResultBox>
  );
}
