import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { questionsIn, surveyText } from './survey.js';
import styles from './Survey.module.css';

// The survey as people will see it. Rule R16 in specs/survey-checker.md.
export default function Survey({ item, copy }) {
  const questions = questionsIn(item);
  if (questions.length === 0) return null;
  return (
    <ResultBox
      heading="How people will see it"
      actions={
        <Button
          variant="quiet"
          onClick={() => copy(surveyText(item), 'survey')}
        >
          Copy survey
        </Button>
      }
    >
      <ol className={styles.questions}>
        {questions.map(({ id, text, hint, answers }) => (
          <li key={id}>
            <p>{text}</p>
            {hint && <p className={styles.hint}>{hint}</p>}
            {answers.length > 0 && (
              <ul className={styles.answers}>
                {answers.map((answer, index) => (
                  <li key={index}>{answer}</li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </ResultBox>
  );
}
