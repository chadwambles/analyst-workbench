import { NavLink } from 'react-router';
import { inGroups, toolPath } from '../tools/registry.js';
import Panel from './Panel.jsx';
import styles from './ToolList.module.css';

const linkClass = ({ isActive }) =>
  isActive ? `${styles.link} ${styles.current}` : styles.link;

// current: the id of the tool that is open, if there is one. Its group is always
// expanded, so its heading is no button. opened: the ids of the groups that the
// visitor opened. onToggle gets the id of a group and the press.
// pages: [{ path, name }], shown under the tools on a phone, where the header
// has no room for them.
export default function ToolList({ tools, current, opened, onToggle, pages }) {
  return (
    <Panel compact scrolls>
      <nav className={styles.nav} aria-labelledby="tool-list-label">
        <p id="tool-list-label" className={styles.label}>
          Tools
        </p>
        <div className={styles.groups}>
          {inGroups(tools, ({ id }) => id).map(({ id, name, items }) => {
            const hasCurrent = items.some((tool) => tool.id === current);
            const isOpen = hasCurrent || opened.includes(id);
            const headingId = `tool-group-${id}`;
            const listId = `${headingId}-list`;
            return (
              <div key={id}>
                {hasCurrent ? (
                  <p id={headingId} className={styles.heading}>
                    {name}
                  </p>
                ) : (
                  <button
                    type="button"
                    id={headingId}
                    className={`${styles.heading} ${styles.toggle}`}
                    aria-expanded={isOpen}
                    aria-controls={listId}
                    onClick={(event) => onToggle(id, event)}
                  >
                    {name}
                  </button>
                )}
                <ul
                  id={listId}
                  className={styles.list}
                  aria-labelledby={headingId}
                  hidden={!isOpen}
                >
                  {items.map((tool) => (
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
              </div>
            );
          })}
        </div>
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
