import { useState } from 'react';
import Button from '../components/Button.jsx';
import Panel from '../components/Panel.jsx';
import Workspace from '../components/Workspace.jsx';
import styles from './LayoutPage.module.css';

const ITEMS = ['First item', 'Second item', 'Third item'];

export default function LayoutPage() {
  const [selected, setSelected] = useState(ITEMS[0]);
  const [editorOpen, setEditorOpen] = useState(false);

  function open(item) {
    setSelected(item);
    setEditorOpen(true);
  }

  return (
    <Workspace
      itemsLabel="Sample items"
      backLabel="Back to items"
      editorOpen={editorOpen}
      onBack={() => setEditorOpen(false)}
      items={
        <Panel>
          <div className={styles.stack}>
            {ITEMS.map((item) => (
              <Button key={item} variant="quiet" onClick={() => open(item)}>
                {item}
              </Button>
            ))}
          </div>
        </Panel>
      }
      editor={
        <Panel footer="Sample footer">
          <div className={styles.stack}>
            <h1>{selected}</h1>
            <p>
              Sample text that is long enough to wrap onto more than one line,
              so it is easy to see whether the editor column stays inside the
              screen at every width.
            </p>
          </div>
        </Panel>
      }
    />
  );
}
