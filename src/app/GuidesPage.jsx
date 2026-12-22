import { Link } from 'react-router';
import Panel from '../components/Panel.jsx';
import { readGuide } from '../lib/guide.js';
import { toolPath } from '../tools/registry.js';
import { resources } from '../tools/resources.js';
import styles from './ListPage.module.css';

export default function GuidesPage() {
  return (
    <main>
      <Panel>
        <div className={styles.page}>
          <h1 id="guides">Guides</h1>
          <p>Short reads on doing the work well. Two minutes each.</p>
          <ul className={styles.list} aria-labelledby="guides">
            {resources.map(({ toolId, toolName, guide }) => (
              <li key={toolId} className={styles.entry}>
                <h2 className={styles.name}>
                  <Link to={`${toolPath({ id: toolId })}/guide`}>
                    {readGuide(guide)[0].text}
                  </Link>
                </h2>
                <p>For the {toolName}.</p>
              </li>
            ))}
          </ul>
          <p className={styles.more}>More follow with each tool.</p>
        </div>
      </Panel>
    </main>
  );
}
