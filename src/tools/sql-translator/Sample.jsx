import SqlTranslator from './index.jsx';
import samples from './samples.previews.js';

// The tool with invented translations in it, for trying things out. It is saved apart
// from the visitor's own translations.
export default function Sample() {
  return <SqlTranslator saveAs="sql-translator-sample" samples={samples} />;
}
