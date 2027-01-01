import FormulaErrors from './index.jsx';
import samples from './sample.json';

// The tool with invented errors in it, for trying things out. It is saved apart from
// the visitor's own errors.
export default function Sample() {
  return <FormulaErrors saveAs="formula-error-sample" samples={samples} />;
}
