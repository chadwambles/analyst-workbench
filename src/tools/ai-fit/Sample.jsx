import AiFitCheck from './index.jsx';
import samples from './sample.json';

// The tool with invented jobs in it, for trying things out. It is saved apart from
// the visitor's own jobs.
export default function Sample() {
  return <AiFitCheck saveAs="ai-fit-sample" samples={samples} />;
}
