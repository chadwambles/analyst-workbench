import Panel from '../components/Panel.jsx';

export default function ToolPlaceholderPage({ name }) {
  return (
    <main>
      <Panel>
        <h1>{name}</h1>
        <p>This tool is being built.</p>
      </Panel>
    </main>
  );
}
