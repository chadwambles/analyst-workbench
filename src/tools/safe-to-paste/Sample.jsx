import SafeToPaste from './index.jsx';
import samples from './sample.json';
import texts from './samples.js';

// The tool with invented word lists and texts in it, for trying things out. The lists are
// saved apart from the visitor's own, and the texts aren't saved at all.
export default function Sample() {
  return (
    <SafeToPaste
      saveAs="safe-to-paste-sample"
      samples={samples}
      texts={texts}
    />
  );
}
