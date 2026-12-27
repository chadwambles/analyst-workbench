import { Link } from 'react-router';
import { inGroups, readyTools, tools } from '../../../../tools/registry.js';
import { pages } from '../../../pages.js';
import { lookPath } from '../names.js';
import FindTool from './FindTool.jsx';
import styles from './Home.module.css';
import parts from './parts.module.css';

const soon = tools.length - readyTools.length;

// Every tool on one line each, in two columns.
export default function Home() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.brand}>Analyst Workbench</span>
        <div className={styles.find}>
          <FindTool />
        </div>
        <nav className={styles.pages} aria-label="Pages">
          {[...pages, { path: '/about', name: 'About' }].map((page) => (
            <Link key={page.path} to={page.path} className={parts.link}>
              {page.name}
            </Link>
          ))}
        </nav>
      </header>
      <main tabIndex={-1} className={styles.main}>
        <h1 className={styles.title}>
          Working tools for business analysts, data analysts and product owners
        </h1>
        <p className={styles.about}>
          Small, separate tools for the documents and checks you produce every
          week. Open one, do the work, and copy or download the result.
        </p>
        <p className={styles.about}>
          {readyTools.length} tools are ready to use, and {soon}{' '}
          {soon === 1 ? 'is' : 'are'} coming soon. Your work stays on this
          device. There is no account and nothing is uploaded.
        </p>
        <div className={styles.groups}>
          {inGroups(tools, ({ id }) => id).map(({ id, name, items }) => (
            <section key={id} className={styles.group}>
              <h2 id={`unfold-${id}`} className={styles.heading}>
                {name}
              </h2>
              <ul aria-labelledby={`unfold-${id}`}>
                {items.map((tool) => (
                  <li key={tool.id} className={styles.tool}>
                    {tool.available ? (
                      <Link
                        to={lookPath('unfold', tool.id)}
                        className={styles.name}
                      >
                        {tool.name}
                      </Link>
                    ) : (
                      <span className={styles.name}>{tool.name}</span>
                    )}
                    <span className={parts.small}>
                      {tool.description}
                      {!tool.available && '. Coming soon'}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
