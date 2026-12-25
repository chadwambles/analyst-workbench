import { NavLink } from 'react-router';
import { toolPath } from '../tools/registry.js';
import Panel from './Panel.jsx';
import styles from './ToolList.module.css';

const linkClass = ({ isActive }) =>
  isActive ? `${styles.link} ${styles.current}` : styles.link;

// pages: [{ path, name }], shown under the tools on a phone, where the header
// has no room for them.
export default function ToolList({ tools, pages }) {
  return (
    <Panel compact scrolls>
      <nav className={styles.nav} aria-labelledby="tool-list-label">
        <p id="tool-list-label" className={styles.label}>
          Tools
        </p>
        <ul className={styles.list}>
          {tools.map((tool) => (
            <li key={tool.id}>
              {tool.available ? (
                <NavLink to={toolPath(tool)} className={linkClass}>
                  {tool.name}
                </NavLink>
              ) : (
                <div className={styles.soon}>
                  <span>{tool.name}</span>
                  <span className={styles.status}>Coming soon</span>
                </div>
              )}
            </li>
          ))}
        </ul>
      </nav>
      <nav
        className={`${styles.nav} ${styles.pages}`}
        aria-label="Guides and templates"
      >
        <ul className={styles.list}>
          {pages.map(({ path, name }) => (
            <li key={path}>
              <NavLink to={path} className={linkClass}>
                {name}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <aside className={styles.note} aria-label="How the tools work">
        Every tool works on its own. Open one, use it, export, done.
      </aside>
    </Panel>
  );
}
