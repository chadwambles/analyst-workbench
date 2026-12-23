import sample from './sample.json';
import DataProfileQueries from './index.jsx';

// The tool with invented tables in it, for trying things out. It is saved apart
// from the visitor's own tables.
export default function Sample() {
  return (
    <DataProfileQueries saveAs="data-profile-queries-sample" samples={sample} />
  );
}
