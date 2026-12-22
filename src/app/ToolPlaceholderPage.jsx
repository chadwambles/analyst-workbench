import Panel from '../components/Panel.jsx';
import Workspace from '../components/Workspace.jsx';

export default function ToolPlaceholderPage({ name }) {
  return (
    <Workspace
      editor={
        <Panel>
          <h1>{name}</h1>
          <p>This tool is being built.</p>
        </Panel>
      }
    />
  );
}
