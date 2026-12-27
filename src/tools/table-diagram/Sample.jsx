import sample from './sample.json';
import TableDiagram from './index.jsx';

// The tool with invented diagrams in it, for trying things out. It is saved apart
// from the visitor's own diagrams.
export default function Sample() {
  return <TableDiagram saveAs="table-diagram-sample" samples={sample} />;
}
