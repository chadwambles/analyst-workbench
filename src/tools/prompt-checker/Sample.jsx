import PromptChecker from './index.jsx';
import samples from './sample.json';

// The tool with invented prompts in it, for trying things out. It is saved apart from
// the visitor's own prompts.
export default function Sample() {
  return <PromptChecker saveAs="prompt-checker-sample" samples={samples} />;
}
