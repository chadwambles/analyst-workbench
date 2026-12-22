import { Link } from 'react-router';
import Panel from '../components/Panel.jsx';
import { toolPath } from '../tools/registry.js';
import { resources } from '../tools/resources.js';
import styles from './ListPage.module.css';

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
                    Download the {template.name.toLowerCase()}
                  </a>
                  <Link to={toolPath({ id: toolId })}>Open the {toolName}</Link>
                </p>
              </li>
            ))}
          </ul>
          <p className={styles.more}>More follow with each tool.</p>
        </div>
      </Panel>
    </main>
  );
}
