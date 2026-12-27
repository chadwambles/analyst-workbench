import sample from './sample.json';
import BugReport from './index.jsx';

// The tool with invented reports in it, for trying things out. It is saved apart
// from the visitor's own reports.
export default function Sample() {
  return <BugReport saveAs="bug-report-sample" samples={sample} />;
}
