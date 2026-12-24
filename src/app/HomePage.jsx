import { Link } from 'react-router';
import Panel from '../components/Panel.jsx';
import { toolPath, tools } from '../tools/registry.js';
import styles from './HomePage.module.css';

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
          <p>
            All nine tools are ready to use: the user story writer, the test
            case generator, the traceability matrix, data profile queries, the
            prioritization scorer, the stakeholder map, the process map, KPI
            cards and the readout builder.
          </p>
        </div>
      </Panel>

      <Panel>
        <h2 id="home-tools">The nine tools</h2>
        <ul className={styles.tools} aria-labelledby="home-tools">
          {tools.map((tool) => (
            <li key={tool.id} className={styles.tool}>
              <h3 className={styles.name}>
                {tool.available ? (
                  <Link to={toolPath(tool)} className={styles.link}>
                    {tool.name}
                  </Link>
                ) : (
                  tool.name
                )}
              </h3>
              <p>{tool.description}</p>
              {!tool.available && <p className={styles.status}>Coming soon</p>}
            </li>
          ))}
        </ul>
      </Panel>
    </main>
  );
}
