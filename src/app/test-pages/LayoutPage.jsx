import { useState } from 'react';
import { useSearchParams } from 'react-router';
import ItemList from '../../components/ItemList.jsx';
import NextBar from '../../components/NextBar.jsx';
import Workspace from '../../components/Workspace.jsx';
import styles from './LayoutPage.module.css';

const ITEMS = ['First item', 'Second item', 'Third item'];

export default function LayoutPage() {
  const [selected, setSelected] = useState(ITEMS[0]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [params] = useSearchParams();

  function open(item) {
    setSelected(item);
    setEditorOpen(true);
  }

  if (params.has('single')) {
    return <Workspace editor={<h1>One thing to edit</h1>} />;
  }

  return (
    <Workspace
      itemsLabel="Sample items"
      backLabel="Back to items"
      editorOpen={editorOpen}
      bar={<NextBar next={null} status="Ready" counts={[]} />}
      onBack={() => setEditorOpen(false)}
      items={
        <ItemList
          heading="Sample items"
          newLabel="New sample item"
          items={ITEMS.map((title) => ({
            id: title,
            title,
            status: 'Ready',
            ready: true,
          }))}
          selectedId={selected}
          onSelect={open}
          onNew={() => {}}
        />
      }
      editor={
        <div className={styles.stack}>
          <h1>{selected}</h1>
          <p>
            Sample text that is long enough to wrap onto more than one line, so
            it is easy to see whether the editor column stays inside the screen
            at every width.
          </p>
        </div>
      }
    />
  );
}
