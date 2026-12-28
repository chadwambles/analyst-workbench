import Sign from '../../components/Sign.jsx';
import styles from './FromWords.module.css';

const NONE = 'none';

function Means({ line, isFirst, onAnswer }) {
  const { words, reads, choices, means, state, isChosen, reason } = line;
  const isAsked = state === 'ask';
  const wrong = {
    again: "I don't know this word.",
    cant: "The tool can't do this yet.",
  }[state];
  const canChoose =
    choices.length > 1 || means === NONE || (isChosen && choices.length > 0);
  const chosen = choices.find((one) => one.means === means)?.words;
  // A time says more than its column.
  const text = line.isWhole ? reads : (chosen ?? reads);
  return (
    <>
      {isAsked && (
        <span className={styles.quiet}>
          {isFirst ? 'Asked above' : 'Asked next'}
        </span>
      )}
      {!isAsked && canChoose && (
        <span className={styles.choice}>
          <span aria-hidden="true" className={styles.chosen}>
            {means === NONE ? 'None of these' : text}
          </span>
          <Sign name="arrow" isOpen />
          <select
            aria-label={`Read "${words}" as`}
            data-words={words.toLowerCase()}
            value={means}
            onChange={({ target }) => onAnswer(words, target.value)}
          >
            {means === '' && <option value="">Choose</option>}
            {choices.map((one) => (
              <option key={one.means} value={one.means}>
                {one.words}
              </option>
            ))}
            <option value={NONE}>None of these</option>
          </select>
        </span>
      )}
      {!isAsked &&
        !canChoose &&
        !wrong &&
        (text || <span className={styles.quiet}>Not read yet</span>)}
      {wrong && (
        <span className={styles.wrong}>
          <Sign name="found" />
          {line.isAsk ? 'Say this another way.' : wrong}
        </span>
      )}
      {!wrong && !isAsked && (isChosen || reason) && (
        <span className={styles.reason}>
          {isChosen ? 'You chose this' : reason}
        </span>
      )}
    </>
  );
}

// "How I read it": each part of the question, and what it became. Rule R15.
export default function Reading({ reading, onAnswer }) {
  const { lines, notNeeded, asks, again } = reading;
  const said = new Set();
  return (
    <>
      <dl className={styles.reading}>
        {lines.map((line, index) => {
          // The question above is about one of them.
          const isFirst =
            asks[0]?.words.toLowerCase() === line.words.toLowerCase();
          return (
            <div key={index}>
              <dt>{line.words}</dt>
              <dd>
                <Means line={line} isFirst={isFirst} onAnswer={onAnswer} />
              </dd>
            </div>
          );
        })}
      </dl>
      {again.map(({ words, text }) => {
        if (said.has(text)) return null;
        said.add(text);
        return (
          <p key={words} className={styles.note}>
            {text}
          </p>
        );
      })}
      {notNeeded.length > 0 && (
        <p className={styles.note}>Not needed: {notNeeded.join(', ')}</p>
      )}
    </>
  );
}
