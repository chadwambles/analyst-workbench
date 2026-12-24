import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router';
import AgentInstructions from '../../components/AgentInstructions.jsx';
import Button from '../../components/Button.jsx';
import Callout from '../../components/Callout.jsx';
import ChecksTable from '../../components/ChecksTable.jsx';
import CountBar from '../../components/CountBar.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import FileButton from '../../components/FileButton.jsx';
import ImportPanel from '../../components/ImportPanel.jsx';
import ItemList from '../../components/ItemList.jsx';
import Notice from '../../components/Notice.jsx';
import Panel from '../../components/Panel.jsx';
import Pill from '../../components/Pill.jsx';
import SentenceBuilder from '../../components/SentenceBuilder.jsx';
import Toast from '../../components/Toast.jsx';
import { readTable } from '../../lib/import.js';
import { newId } from '../../lib/ids.js';
import styles from './ComponentsPage.module.css';

function SampleSentence() {
  const [values, setValues] = useState({ filled: 'a filled part', empty: '' });
  return (
    <SentenceBuilder
      label="Sample sentence"
      onChange={(id, text) => setValues({ ...values, [id]: text })}
      segments={[
        'This has ',
        {
          id: 'filled',
          label: 'Filled part',
          value: values.filled,
          prompt: 'type here',
          limit: 60,
          after: ',',
        },
        ' and this has ',
        {
          id: 'empty',
          label: 'Empty part',
          value: values.empty,
          prompt: 'an empty part',
          limit: 60,
          after: '.',
        },
      ]}
    />
  );
}

function SampleChecks() {
  const [checks, setChecks] = useState([
    { id: 'a', kind: 'allow', given: 'a filled cell', when: '', then: '' },
    { id: 'b', kind: 'refuse', given: '', when: '', then: '' },
  ]);
  return (
    <ChecksTable
      name="Checks"
      item="check"
      checks={checks}
      kinds={{
        allow: { words: 'It allows', color: 'allow' },
        refuse: { words: 'It refuses', color: 'refuse' },
        edge: { words: 'Edge case', color: 'edge' },
      }}
      columns={[
        { part: 'given', label: 'Given', prompt: 'the starting point' },
        { part: 'when', label: 'When', prompt: 'what happens' },
        { part: 'then', label: 'Then', prompt: 'what should follow' },
      ].map((column) => ({ ...column, limit: 60 }))}
      onAdd={() =>
        setChecks([
          ...checks,
          { id: newId(), kind: 'edge', given: '', when: '', then: '' },
        ])
      }
      onChange={(id, part, value) =>
        setChecks(
          checks.map((check) =>
            check.id === id ? { ...check, [part]: value } : check,
          ),
        )
      }
      onDelete={(id) => setChecks(checks.filter((check) => check.id !== id))}
    />
  );
}

function SampleToast() {
  const areaRef = useRef(null);
  const [toast, setToast] = useState(null);
  const close = useCallback(() => setToast(null), []);
  return (
    <>
      <div>
        <Button
          variant="quiet"
          onClick={() =>
            setToast({
              id: newId(),
              message: 'Something happened.',
              action: 'Take it back',
              onAction: close,
            })
          }
        >
          Show a toast
        </Button>
      </div>
      <Toast ref={areaRef} toasts={toast ? [toast] : []} onClose={close} />
    </>
  );
}

// A made-up tool, to show that the panel works for any of them.
function readPlants(text) {
  const { rows, missing } = readTable(text, {
    columns: ['plant', 'pots'],
    required: ['plant'],
  });
  if (missing) return { problem: 'There is no "plant" column.' };
  return {
    found: rows.map(({ values: { plant, pots } }) =>
      plant
        ? {
            title: plant,
            detail: `${pots} pots.`,
            status: 'Watered',
            ready: true,
            value: plant,
          }
        : { title: 'No name', problem: 'It needs a name.' },
    ),
  };
}

const PLANT_SKILL =
  '---\nname: water-plants\ndescription: Waters plants.\n---\n\n# Plants\n\nWater them.\n';

function PlantImport() {
  const [open, setOpen] = useState(false);
  const [plants, setPlants] = useState([]);
  if (!open) {
    return (
      <div>
        <Button variant="quiet" onClick={() => setOpen(true)}>
          Import plants
        </Button>
        <p>Plants: {plants.join(', ') || 'none'}</p>
      </div>
    );
  }
  return (
    <ImportPanel
      item="plant"
      items="plants"
      pasteHint="Two columns: plant, pots."
      readFile={readPlants}
      readText={readPlants}
      onAdd={(added) => {
        setPlants([...plants, ...added]);
        setOpen(false);
      }}
      onCancel={() => setOpen(false)}
    />
  );
}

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
            <Pill color="allow">It allows</Pill>
            <Pill color="refuse">It refuses</Pill>
            <Pill color="edge">Edge case</Pill>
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
        footer={
          <FileButton accept=".txt" onRead={() => {}}>
            Choose a file
          </FileButton>
        }
      />

      <PlantImport />

      <Panel>
        <AgentInstructions
          skill={PLANT_SKILL}
          task="water plants"
          item="a watering plan"
          onCopied={() => {}}
        />
      </Panel>

      <EmptyState
        heading="Empty state"
        text="What the tool does, in two sentences. This is the second one."
      >
        <Button>Start the work</Button>
      </EmptyState>

      <Notice message="Something went wrong, in plain words.">
        <Button variant="white">Do something about it</Button>
      </Notice>

      <Panel>
        <div className={styles.section}>
          <h2>Sentence builder</h2>
          <SampleSentence />
        </div>
      </Panel>

      <Panel>
        <div className={styles.section}>
          <h2>Checks table</h2>
          <SampleChecks />
        </div>
      </Panel>

      <Panel
        footer={
          <CountBar
            counts={[
              { id: 'a', count: 2, words: 'things' },
              { id: 'b', count: 1, words: 'other thing' },
            ]}
          />
        }
      >
        <div className={styles.section}>
          <h2>Callout and count bar</h2>
          <Callout
            label="Sample callout with a kind"
            pill={<Pill color="edge">Edge case</Pill>}
            message="The one thing still missing."
            action="Add the thing"
            onAction={() => {}}
          />
          <Callout
            label="Sample callout"
            message="A callout without a kind."
            action="Fill the gap"
            onAction={() => {}}
          />
        </div>
      </Panel>

      <Panel>
        <div className={styles.section}>
          <h2>Toast</h2>
          <SampleToast />
        </div>
      </Panel>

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
