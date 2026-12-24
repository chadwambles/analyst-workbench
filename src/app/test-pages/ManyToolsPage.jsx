import Panel from '../../components/Panel.jsx';
import { tools } from '../../tools/registry.js';
import Shell from '../Shell.jsx';

// The site as it will be with 20 tools. The added ones are invented, and their
// links go nowhere.
const invented = Array.from({ length: 20 - tools.length }, (_, index) => ({
  id: `invented-${index + 1}`,
  name: `Invented tool ${tools.length + index + 1}`,
  description: `Stands in for tool number ${tools.length + index + 1}`,
  available: true,
}));

export default function ManyToolsPage() {
  return (
    <Shell tools={[...tools, ...invented]}>
      <main>
        <Panel>
          <h1>Twenty tools</h1>
        </Panel>
      </main>
    </Shell>
  );
}
