import FoundList from '../../components/FoundList.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { findingsOf } from './findings.js';
import { treeOf } from './tree.js';

// The sums and what was found. Rule R13 in specs/metric-tree.md.
export default function Found({ item: tree }) {
  const shape = treeOf(tree);
  const rows = tree.parts
    .map((part, index) => {
      const found = findingsOf(part, shape);
      const lines = found.filter(({ isFine }) => !isFine);
      return {
        id: part.id,
        number: index + 1,
        words: part.name.trim() || `Part ${index + 1}`,
        fine: found.filter(({ isFine }) => isFine).map(({ line }) => line),
        lines: lines.map(({ line }) => line),
        keep: lines.length > 0 ? part.keep : '',
      };
    })
    .filter(({ fine, lines }) => fine.length + lines.length > 0);
  if (rows.length === 0) return null;
  return (
    <ResultBox
      heading="What was found"
      note={
        "The tool checks the math. It doesn't know whether these are the right parts."
      }
    >
      <FoundList name={'What was found for each part'} rows={rows} />
    </ResultBox>
  );
}
