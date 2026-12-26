import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { linksInWords, linksText } from './linkWords.js';
import styles from './LinkWords.module.css';

// R10.
export default function LinkWords({ item: diagram, copy }) {
  const lines = linksInWords(diagram);
  if (lines.length === 0) return null;
  return (
    <ResultBox
      heading="The links in words"
      actions={
        <Button
          variant="quiet"
          onClick={() => copy(linksText(diagram), 'links')}
        >
          Copy the links
        </Button>
      }
    >
      <ul className={styles.list}>
        {lines.map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ul>
    </ResultBox>
  );
}
