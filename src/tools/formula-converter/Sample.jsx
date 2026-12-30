import FormulaConverter from './index.jsx';
import samples from './sample.json';

// The tool with invented formulas in it, for trying things out. It is saved apart from
// the visitor's own conversions.
export default function Sample() {
  return (
    <FormulaConverter saveAs="formula-converter-sample" samples={samples} />
  );
}
