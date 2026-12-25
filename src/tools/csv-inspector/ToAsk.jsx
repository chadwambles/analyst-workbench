import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { questionList, toAsk } from './logic.js';
import styles from './ToAsk.module.css';

// R11. The open questions, for the person who owns the data.
export default function ToAsk({ item: inspection, copy }) {
  const lines = toAsk(inspection);
  if (lines.length === 0) return null;
  return (
    <ResultBox
      heading="Questions for the owner"
      actions={
        <Button
          variant="quiet"
          onClick={() => copy(questionList(inspection), 'questions')}
        >
          Copy questions
        </Button>
      }
    >
      <ol className={styles.list}>
        {lines.map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ol>
    </ResultBox>
  );
}
