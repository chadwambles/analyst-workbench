import { Link } from 'react-router';
import Panel from '../components/Panel.jsx';
import { toolPath } from '../tools/registry.js';
import { resources } from '../tools/resources.js';
import styles from './ListPage.module.css';

// In the middle of a sentence. "KPI" and "RACI" keep their capitals.
const inSentence = (name) =>
  /^[A-Z][a-z]/.test(name) ? name[0].toLowerCase() + name.slice(1) : name;

export default function TemplatesPage() {
  return (
    <main>
      <Panel>
        <div className={styles.page}>
          <h1 id="templates">Templates</h1>
          <p>Blank files for when you can&apos;t use the site.</p>
          <ul className={styles.list} aria-labelledby="templates">
            {resources.map(({ toolId, toolName, template }) => (
              <li key={toolId} className={styles.entry}>
                <h2 className={styles.name}>{template.name}</h2>
                <p>
                  {template.format}, for the {toolName}.
                </p>
                <p className={styles.links}>
                  <a href={template.href} download={template.fileName}>
                    Download the {inSentence(template.name)}
                  </a>
                  <Link to={toolPath({ id: toolId })}>Open the {toolName}</Link>
                </p>
              </li>
            ))}
          </ul>
        </div>
      </Panel>
    </main>
  );
}
