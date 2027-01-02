import AnswerChecker from './index.jsx';
import samples from './sample.json';

// The tool with invented answers in it, for trying things out. It is saved apart from
// the visitor's own answers.
export default function Sample() {
  return <AnswerChecker saveAs="answer-checker-sample" samples={samples} />;
}
