import { partsWithText } from '../lib/textResult.js';
import Button from './Button.jsx';
import ResultBox from './ResultBox.jsx';
import styles from './TextResult.module.css';

const List = ({ items, steps }) => {
  const Tag = steps ? 'ol' : 'ul';
  return (
    <Tag className={styles.list}>
      {(items ?? steps).map((words, index) => (
        <li key={index}>{words}</li>
      ))}
    </Tag>
  );
};

// A finished text to read and copy, such as a request to send. result: see
// lib/textResult.js. text: what the button copies, and what: its name, such as
// 'request'. action: the words on the button, when those differ. copy: from SheetTool. hint and note: see ResultBox. children: more
// buttons.
export default function TextResult({
  heading,
  result,
  what,
  action = `Copy ${what}`,
  copy,
  text: copied,
  hint,
  note,
  children,
}) {
  return (
    <ResultBox
      heading={heading}
      hint={hint}
      note={note}
      actions={
        <>
          <Button variant="quiet" onClick={() => copy(copied, what)}>
            {action}
          </Button>
          {children}
        </>
      }
    >
      <h3 className={styles.title}>{result.title}</h3>
      {partsWithText(result).map((part, index) => {
        const { heading: name, text, body, items, steps } = part;
        if (name && text) {
          return (
            <p key={index} className={styles.line}>
              <span className={styles.name}>{name}:</span> {text}
            </p>
          );
        }
        return (
          <div key={index} className={styles.part}>
            {name && <h4 className={styles.heading}>{name}</h4>}
            {items || steps ? (
              <List {...{ items, steps }} />
            ) : (
              <p>{body ?? text}</p>
            )}
          </div>
        );
      })}
    </ResultBox>
  );
}
