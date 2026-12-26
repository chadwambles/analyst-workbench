import sample from './sample.json';
import CategoryCleaner from './index.jsx';

// The tool with invented cleanups in it, for trying things out. It is saved apart
// from the visitor's own cleanups.
export default function Sample() {
  return <CategoryCleaner saveAs="category-cleaner-sample" samples={sample} />;
}
