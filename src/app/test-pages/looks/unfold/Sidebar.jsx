import { useState } from 'react';
import { Link } from 'react-router';
import { inGroups, tools } from '../../../../tools/registry.js';
import { pages } from '../../../pages.js';
import { lookPath } from '../names.js';
import FindTool from './FindTool.jsx';
import { Arrow, StatusMark } from './Marks.jsx';
import Menu from './Menu.jsx';
import parts from './parts.module.css';
import styles from './Sidebar.module.css';

const groups = inGroups(tools, ({ id }) => id);

// The seven headings, in place of the items. The one with this tool starts open.
function AllTools({ toolId }) {
  const [opened, setOpened] = useState(() =>
    groups
      .filter(({ items }) => items.some(({ id }) => id === toolId))
      .map(({ id }) => id),
  );
  return (
    <nav aria-label="Tools" className={styles.list}>
      {groups.map(({ id, name, items }) => {
        const isOpen = opened.includes(id);
        return (
          <div key={id}>
            <button
              type="button"
              className={styles.group}
              aria-expanded={isOpen}
              onClick={() =>
                setOpened(
                  isOpen ? opened.filter((one) => one !== id) : [...opened, id],
                )
              }
            >
              {name}
              <Arrow isOpen={isOpen} />
            </button>
            {isOpen && (
              <ul>
                {items.map((tool) => (
                  <li key={tool.id}>
                    {tool.available ? (
                      <Link
                        to={lookPath('unfold', tool.id)}
                        className={styles.tool}
                        aria-current={tool.id === toolId ? 'page' : undefined}
                      >
                        {tool.name}
                      </Link>
                    ) : (
                      <span className={styles.tool}>
                        {tool.name}
                        <span className={parts.small}> Coming soon</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}

// The visitor's items, with the tools behind one button.
export default function Sidebar({
  ref,
  work,
  toolId,
  onSelect,
  onNew,
  onClose,
}) {
  const { tool, items, item, notHere } = work;
  const { words } = tool;
  const [showsTools, setShowsTools] = useState(false);
  return (
    <aside
      ref={ref}
      className={styles.sidebar}
      aria-label={`Tools and your ${words.items}`}
      data-on-wash
      onKeyDown={({ key }) => key === 'Escape' && onClose()}
    >
      <div className={styles.head}>
        <div className={styles.brandLine}>
          <Link to={lookPath('unfold', 'home')} className={styles.brand}>
            Analyst Workbench
          </Link>
          <button
            type="button"
            className={`${parts.button} ${styles.close}`}
            onClick={onClose}
          >
            Close
          </button>
        </div>
        <FindTool />
        <div className={styles.headLine}>
          <p className={styles.toolName}>{tool.name}</p>
          <button
            type="button"
            className={parts.button}
            onClick={() => setShowsTools(!showsTools)}
          >
            {showsTools ? `Back to your ${words.items}` : 'All tools'}
          </button>
        </div>
        {!showsTools && items.length > 0 && (
          <div className={styles.headLine}>
            <h2 className={styles.heading}>
              Your {words.items}{' '}
              <span className={styles.count}>{items.length}</span>
            </h2>
            <button
              type="button"
              className={parts.button}
              aria-label={`New ${words.item}`}
              onClick={onNew}
            >
              New
            </button>
            <Menu
              name={`More for your ${words.items}`}
              choices={[
                {
                  words: `Import ${words.items}`,
                  onPick: () => notHere('Import'),
                },
                {
                  words: 'Download backup',
                  onPick: () => notHere('Download backup'),
                },
                {
                  words: 'Restore backup',
                  onPick: () => notHere('Restore backup'),
                },
              ]}
            >
              ...
            </Menu>
          </div>
        )}
      </div>
      <div className={styles.scroll}>
        {showsTools && <AllTools toolId={toolId} />}
        {!showsTools && items.length > 0 && (
          <ul className={styles.list} aria-label={`Your ${words.items}`}>
            {items.map(({ id, title, status, ready }) => (
              <li key={id}>
                <button
                  type="button"
                  className={styles.item}
                  aria-current={id === item.id ? 'true' : undefined}
                  onClick={() => onSelect(id)}
                >
                  <span data-own>{title}</span>
                  <span className={`${styles.status} ${parts.small}`}>
                    <StatusMark ready={ready} />
                    {status}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className={styles.foot}>
        <nav className={styles.pages} aria-label="Pages">
          {[...pages, { path: '/about', name: 'About' }].map((page) => (
            <Link key={page.path} to={page.path} className={parts.link}>
              {page.name}
            </Link>
          ))}
        </nav>
        <p className={parts.small}>Your work stays on this device</p>
      </div>
    </aside>
  );
}
