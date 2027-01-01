import Workbooks from './index.jsx';
import samples from './sample.json';

// The tool with invented workbooks in it, for trying things out. It is saved apart from
// the visitor's own workbooks.
export default function Sample() {
  return <Workbooks saveAs="workbook-checker-sample" samples={samples} />;
}
