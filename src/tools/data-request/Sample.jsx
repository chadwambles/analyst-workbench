import sample from './sample.json';
import DataRequest from './index.jsx';

// The tool with invented requests in it, for trying things out. It is saved apart
// from the visitor's own requests.
export default function Sample() {
  return <DataRequest saveAs="data-request-sample" samples={sample} />;
}
