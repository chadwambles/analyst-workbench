import sample from './sample.json';
import ScopeLine from './index.jsx';

// The tool with invented scopes in it, for trying things out. It is saved apart
// from the visitor's own scopes.
export default function Sample() {
  return <ScopeLine saveAs="scope-line-sample" samples={sample} />;
}
