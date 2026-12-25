import sample from './sample.json';
import SurveyChecker from './index.jsx';

// The tool with invented surveys in it, for trying things out. It is saved apart
// from the visitor's own surveys.
export default function Sample() {
  return <SurveyChecker saveAs="survey-checker-sample" samples={sample} />;
}
