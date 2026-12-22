import { Link } from 'react-router';
import Button from '../components/Button.jsx';
import ItemList from '../components/ItemList.jsx';
import Panel from '../components/Panel.jsx';
import Pill from '../components/Pill.jsx';
import styles from './ComponentsPage.module.css';

export default function ComponentsPage() {
  return (
    <main className={styles.page}>
      <h1>Components</h1>
      <p>
        Every shared component and its variants.{' '}
        <Link to="/">Go to the home page</Link>
      </p>

      <Panel>
        <div className={styles.section}>
          <h2>Button</h2>
          <div className={styles.row}>
            <Button>Primary button</Button>
            <Button variant="quiet">Quiet button</Button>
          </div>
          <div className={styles.dark} data-surface="dark">
            <p>Highlight is for dark panels.</p>
            <Button variant="highlight">Highlight button</Button>
          </div>
        </div>
      </Panel>

      <div>
        <Button variant="white">White button</Button>
      </div>

      <Panel>
        <div className={styles.section}>
          <h2>Pill</h2>
          <div className={styles.row}>
            <Pill kind="allow" />
            <Pill kind="refuse" />
            <Pill kind="edge" />
          </div>
        </div>
      </Panel>

      <ItemList
        heading="Item list"
        newLabel="New item"
        items={[
          {
            id: 'a',
            title: 'Selected item',
            status: 'Not ready',
            ready: false,
          },
          { id: 'b', title: 'Ready item', status: 'Ready', ready: true },
          { id: 'c', title: 'Unready item', status: 'Not ready', ready: false },
        ]}
        selectedId="a"
        onSelect={() => {}}
        onNew={() => {}}
      />

      <Panel>
        <div className={styles.section}>
          <h2>Panel</h2>
          <p>A panel without a footer.</p>
        </div>
      </Panel>

      <Panel footer="This is the footer.">
        <div className={styles.section}>
          <h2>Panel with a footer</h2>
          <p>A panel with a footer along the bottom.</p>
        </div>
      </Panel>
    </main>
  );
}
