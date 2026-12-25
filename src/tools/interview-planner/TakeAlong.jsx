import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { forWhom, questionList, toTakeAlong } from './ask.js';
import styles from './TakeAlong.module.css';

// R13. The questions as they go on paper.
export default function TakeAlong({ item: interview, copy }) {
  const questions = toTakeAlong(interview);
  if (questions.length === 0) return null;
  return (
    <ResultBox
      heading="To take with you"
      note="Your goals are left out, because the other person can read across the table."
      actions={
        <Button
          variant="quiet"
          onClick={() => copy(questionList(interview), 'questions')}
        >
          Copy questions
        </Button>
      }
    >
      <p>{forWhom(interview)}</p>
      <ol className={styles.list}>
        {questions.map((text, index) => (
          <li key={index}>{text}</li>
        ))}
      </ol>
    </ResultBox>
  );
}
