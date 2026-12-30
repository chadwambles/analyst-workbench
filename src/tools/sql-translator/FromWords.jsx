import { useRef } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import CodeLines from '../../components/CodeLines.jsx';
import Folded from '../../components/Folded.jsx';
import { ChoiceField, TextField } from '../../components/FormField.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { newId } from '../../lib/ids.js';
import { isFilled } from '../../lib/sheet/work.js';
import { splitLines } from '../../lib/sql/lines.js';
import { DATABASES } from '../../lib/sqlNames.js';
import { hasTables, withAnswer } from './asking.js';
import Asked from './Asked.jsx';
import Explanation from './Explanation.jsx';
import styles from './FromWords.module.css';
import { explanationOf, sheet } from './logic.js';
import { promptText } from './prompt.js';
import Reading from './Reading.jsx';
import { askedOf } from './rules.previews.js';
import { MOST_QUESTION } from './shape.previews.js';
import { linesWords } from './shown.js';
import { useMark } from './useMark.js';
import { useRest } from '../../lib/useRest.js';
import { useStill } from './useStill.js';

const EXAMPLE = 'total sales by region since March';
const REST = 400;
// Its SQL ran on the others, with made-up data.
const UNTRIED = ['mysql'];

const NO_SQL = {
  nothing: 'The SQL comes when "Your tables" is right.',
  cant: 'There is no SQL for this one.',
  again: 'The SQL comes when every word is clear.',
  ask: 'The SQL comes when every word is clear.',
};

// The question at the top, then how it was read beside the SQL that it became.
export default function FromWords({ item, change, copy }) {
  const question = useRest(item.question, REST);
  const isTyping = question !== item.question;
  const boxRef = useRef(null);
  useStill(boxRef);
  const reading = askedOf({ ...item, question });
  const isThere = isFilled(question) && hasTables(item);

  // The focus goes on to the next question, or to the part that was asked about.
  function answer(words, means) {
    flushSync(() =>
      change((own) => ({
        ...own,
        // Those of an earlier question go.
        answers: withAnswer(
          own.answers.filter((one) =>
            own.question.toLowerCase().includes(one.words.toLowerCase()),
          ),
          words,
          means,
          newId,
        ).slice(-sheet.tables.answers.limit),
      })),
    );
    const next =
      boxRef.current.querySelector('[data-asked] button') ??
      [...boxRef.current.querySelectorAll('select[data-words]')].find(
        ({ dataset }) => dataset.words === words.toLowerCase(),
      );
    next?.focus();
  }

  return (
    <div ref={boxRef} className={styles.frame}>
      <div
        className={styles.top}
        data-fields
        onKeyDownCapture={(event) => {
          if (event.key !== 'Enter' || event.target.tagName !== 'TEXTAREA')
            return;
          if (event.nativeEvent.isComposing) return;
          event.preventDefault();
          event.stopPropagation();
          event.currentTarget.querySelector('select').focus();
        }}
      >
        <div className={styles.question}>
          <TextField
            label="Question"
            fieldId={`${item.id}-question`}
            value={item.question}
            limit={MOST_QUESTION}
            prompt={EXAMPLE}
            onChange={(text) => change((own) => ({ ...own, question: text }))}
          />
        </div>
        <div className={styles.database}>
          <ChoiceField
            label="Database"
            fieldId={`${item.id}-database`}
            choices={sheet.fields.database.choices}
            value={item.database}
            onChange={(database) => change((own) => ({ ...own, database }))}
          />
        </div>
      </div>
      {isThere && (
        <div className={styles.sides}>
          <div className={styles.side}>
            <ResultBox heading="How I read it" place="reading">
              <Asked asks={reading.asks} onAnswer={answer} />
              {reading.state === 'nothing' && (
                <p className={styles.note}>
                  Nothing is read until &quot;Your tables&quot; is right.
                </p>
              )}
              <Reading reading={reading} onAnswer={answer} />
            </ResultBox>
            {reading.decided.length > 0 && (
              <section className={styles.decided} aria-label="Decided for you">
                <h2 className={styles.small}>What I decided for you</h2>
                <ul className={styles.list}>
                  {reading.decided.map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>
          <div className={styles.side}>
            <TheSql
              key={item.id}
              item={item}
              reading={reading}
              isTyping={isTyping}
              copy={copy}
            />
            <Prompt
              key={`prompt-${reading.state === 'cant'}`}
              item={{ ...item, question }}
              reading={reading}
              isTyping={isTyping}
              copy={copy}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function TheSql({ item, reading, isTyping, copy }) {
  const { marked, onMark, boxRef, backRef, goBack } = useMark(null);
  const { sql, state, cant } = reading;
  const found =
    sql && explanationOf({ lines: splitLines(sql), database: item.database });
  const isReady = Boolean(sql) && !isTyping;
  return (
    <section className={styles.sql} aria-label="The SQL">
      <div className={styles.line}>
        <h2 className={styles.heading}>The SQL</h2>
        <Button
          variant="quiet"
          disabled={!isReady}
          onClick={() => copy(sql, 'SQL')}
        >
          Copy SQL
        </Button>
      </div>
      {sql ? (
        <>
          <div className={isTyping ? styles.waiting : undefined}>
            <CodeLines
              count={sql.split('\n').length}
              marked={marked}
              boxRef={boxRef}
            >
              {(more) => (
                // The keyboard has to reach the box to scroll it.
                <pre
                  {...more}
                  role="region"
                  aria-label="SQL"
                  tabIndex={0}
                  aria-hidden={isTyping || undefined}
                >
                  {sql}
                </pre>
              )}
            </CodeLines>
          </div>
          {goBack ? (
            <div className={styles.back}>
              <Button ref={backRef} variant="quiet" onClick={goBack}>
                Back to where you were
              </Button>
            </div>
          ) : (
            <p className={styles.note}>
              Try it on a small part first. It was written from rules, and never
              run.
              {UNTRIED.includes(item.database) &&
                ` This tool never tried its SQL on ${DATABASES[item.database].words}.`}
            </p>
          )}
          <Folded heading="Explain this SQL">
            <Explanation of={found} mark={{ marked, onMark }} />
            <p aria-live="polite" className={styles.unseen}>
              {marked?.id &&
                `${linesWords(marked)} ${marked.from === marked.to ? 'is' : 'are'} marked in the SQL.`}
            </p>
          </Folded>
        </>
      ) : (
        <>
          <p className={styles.note}>{NO_SQL[state]}</p>
          {cant.map(({ words, text }) => (
            <p key={words}>{text}</p>
          ))}
          {state === 'cant' && (
            <p className={styles.note}>
              It also can&apos;t compare two periods, add up along the way, work
              out a share, or rank inside a group. The window function builder
              does some of that. It never changes or deletes data.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function Prompt({ item, reading, isTyping, copy }) {
  const text = promptText(item, reading);
  if (!text) return null;
  return (
    <Folded
      heading="A prompt for your own AI"
      startsOpen={reading.state === 'cant'}
    >
      <p className={styles.note}>
        The names of your tables and columns are in it, and the values you
        listed. Check what your workplace allows. Your question and the other
        words you gave are in it too.
      </p>
      <div className={styles.back}>
        <Button
          variant="quiet"
          data-place="prompt"
          disabled={isTyping}
          onClick={() => copy(text, 'prompt')}
        >
          Copy a prompt for your own AI
        </Button>
      </div>
      <pre className={styles.prompt}>{text}</pre>
    </Folded>
  );
}
