import sample from './sample.json';
import ReleaseNotes from './index.jsx';

// The tool with invented releases in it, for trying things out. It is saved apart
// from the visitor's own releases.
export default function Sample() {
  return <ReleaseNotes saveAs="release-notes-sample" samples={sample} />;
}
