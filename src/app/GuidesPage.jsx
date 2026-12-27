import { Link } from 'react-router';
import Workspace from '../components/Workspace.jsx';
import { readGuide } from '../lib/guide.js';
import { inGroups, toolPath } from '../tools/registry.js';
import { resources } from '../tools/resources.js';
import styles from './ListPage.module.css';

export default function GuidesPage() {
  return (
    <Workspace
      editor={
        <div className={styles.page}>
          <h1>Guides</h1>
          <p>
            Short reads on doing the work well. None takes more than four
            minutes.
          </p>
          {inGroups(resources, ({ toolId }) => toolId).map(
            ({ id, name, items }) => (
              <section key={id} className={styles.group}>
                <h2 id={`guides-${id}`}>{name}</h2>
                <ul className={styles.list} aria-labelledby={`guides-${id}`}>
                  {items.map(({ toolId, toolName, guide }) => (
                    <li key={toolId} className={styles.entry}>
                      <h3 className={styles.name}>
                        <Link to={`${toolPath({ id: toolId })}/guide`}>
                          {readGuide(guide)[0].text}
                        </Link>
                      </h3>
                      <p>For the {toolName}.</p>
                    </li>
                  ))}
                </ul>
              </section>
            ),
          )}
        </div>
      }
    />
  );
}
