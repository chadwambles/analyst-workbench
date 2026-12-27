import { useState } from 'react';
import { Link } from 'react-router';
import { inGroups, readyTools, tools } from '../../../../tools/registry.js';
import { pages } from '../../../pages.js';
import Finder, { ToolLines } from './Finder.jsx';
import styles from './Home.module.css';

const LINKS = [...pages, { path: '/about', name: 'About' }];

function readyWords() {
  const [ready, soon] = [readyTools.length, tools.length - readyTools.length];
  if (soon === 0) return `All ${ready} tools are ready to use.`;
  return `${ready} tools are ready to use, and ${soon} ${soon === 1 ? 'is' : 'are'} coming soon.`;
}

function Group({ group: { name, items } }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <li className={styles.group}>
      <h2>
        <button
          type="button"
          className={styles.heading}
          aria-expanded={isOpen}
          onClick={() => setIsOpen(!isOpen)}
        >
          <span>{name}</span>
          <span className={styles.count}>{items.length} tools</span>
        </button>
      </h2>
      {isOpen && (
        <div className={styles.tools}>
          <ToolLines items={items} name={name} />
        </div>
      )}
    </li>
  );
}

const Links = ({ className }) => (
  <nav className={className} aria-label="Pages">
    {LINKS.map(({ path, name }) => (
      <Link key={path} to={path} className={styles.link}>
        {name}
      </Link>
    ))}
  </nav>
);

export default function Home() {
  return (
    <>
      <header className={styles.top}>
        <span className={styles.site}>Analyst Workbench</span>
        <Links className={styles.wide} />
      </header>
      <main className={styles.page} tabIndex={-1}>
        <h1 className={styles.title}>
          Working tools for business analysts, data analysts and product owners
        </h1>
        <p className={styles.intro}>
          Small, separate tools for the documents and checks you produce every
          week. Open one, do the work, and copy or download the result.
        </p>
        <Finder>
          <ul
            className={styles.groups}
            aria-label={`The ${tools.length} tools`}
          >
            {inGroups(tools, ({ id }) => id).map((group) => (
              <Group key={group.id} group={group} />
            ))}
          </ul>
        </Finder>
        <footer className={styles.foot}>
          <p>{readyWords()}</p>
          <p>
            Your work stays on this device. There is no account and nothing is
            uploaded.
          </p>
          <Links className={styles.narrow} />
        </footer>
      </main>
    </>
  );
}
