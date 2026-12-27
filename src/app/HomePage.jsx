import { Link } from 'react-router';
import Panel from '../components/Panel.jsx';
import { inGroups, readyTools, toolPath, tools } from '../tools/registry.js';
import styles from './HomePage.module.css';

function readyWords() {
  const [ready, soon] = [readyTools.length, tools.length - readyTools.length];
  if (soon === 0) return `All ${ready} tools are ready to use.`;
  return `${ready} tools are ready to use, and ${soon} ${soon === 1 ? 'is' : 'are'} coming soon.`;
}

export default function HomePage() {
  return (
    <main className={styles.page}>
      <Panel>
        <div className={styles.intro}>
          <h1>
            Working tools for business analysts, data analysts and product
            owners
          </h1>
          <p>
            Small, separate tools for the documents and checks you produce every
            week. Open one, do the work, and copy or download the result.
          </p>
          <p className={styles.privacy}>
            Your work stays on this device. There is no account and nothing is
            uploaded.
          </p>
          <p>{readyWords()}</p>
        </div>
      </Panel>

      <Panel>
        <h2>The {tools.length} tools</h2>
        {inGroups(tools, ({ id }) => id).map(({ id, name, items }) => (
          <section key={id} className={styles.group}>
            <h3 id={`home-${id}`} className={styles.heading}>
              {name}
            </h3>
            <ul className={styles.tools} aria-labelledby={`home-${id}`}>
              {items.map((tool) => (
                <li key={tool.id} className={styles.tool}>
                  <h4 className={styles.name}>
                    {tool.available ? (
                      <Link to={toolPath(tool)} className={styles.link}>
                        {tool.name}
                      </Link>
                    ) : (
                      tool.name
                    )}
                  </h4>
                  <p>{tool.description}</p>
                  {!tool.available && (
                    <p className={styles.status}>Coming soon</p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Panel>
    </main>
  );
}
