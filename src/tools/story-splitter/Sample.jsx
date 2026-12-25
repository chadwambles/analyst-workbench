import sample from './sample.json';
import StorySplitter from './index.jsx';

// The tool with invented stories in it, for trying things out. It is saved apart
// from the visitor's own stories.
export default function Sample() {
  return <StorySplitter saveAs="story-splitter-sample" samples={sample} />;
}
