import FormulaExplainer from './index.jsx';
import samples from './sample.json';

// The tool with invented formulas in it, for trying things out. It is saved apart from
// the visitor's own formulas.
export default function Sample() {
  return (
    <FormulaExplainer saveAs="formula-explainer-sample" samples={samples} />
  );
}
