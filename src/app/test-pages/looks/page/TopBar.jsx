import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { inGroups, tools } from '../../../../tools/registry.js';
import { pages } from '../../../pages.js';
import { lookPath } from '../names.js';
import Finder from './Finder.jsx';
import Menu from './Menu.jsx';
import { pathOf } from './paths.js';
import Press from './Press.jsx';
import Status from './Status.jsx';
import styles from './TopBar.module.css';

const HOME = lookPath('page', 'home');

function ToolSheet({ toolId, onGo }) {
  const fieldRef = useRef(null);
  useEffect(() => fieldRef.current.focus(), []);
  return (
    <div className={styles.wideColumn}>
      <Finder fieldRef={fieldRef} onGo={onGo}>
        <div className={styles.groups}>
          {inGroups(tools, ({ id }) => id).map(({ id, name, items }) => (
            <section key={id} className={styles.group}>
              <h2 className={styles.groupName}>{name}</h2>
              <ul className={styles.plain}>
                {items.map((tool) => (
                  <li key={tool.id}>
                    {tool.available ? (
                      <Link
                        to={pathOf(tool)}
                        className={styles.tool}
                        aria-current={tool.id === toolId ? 'page' : undefined}
                        onClick={onGo}
                      >
                        {tool.name}
                      </Link>
                    ) : (
                      <span className={styles.soon}>
                        {tool.name}. Coming soon
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <nav className={styles.end} aria-label="Pages">
          <Link to={HOME} className={styles.link}>
            Home
          </Link>
          {[...pages, { path: '/about', name: 'About' }].map(
            ({ path, name }) => (
              <Link key={path} to={path} className={styles.link}>
                {name}
              </Link>
            ),
          )}
        </nav>
      </Finder>
    </div>
  );
}

function ItemSheet({ work, onNew, onSelect }) {
  const { tool, items, item } = work;
  const listRef = useRef(null);
  useEffect(() => {
    listRef.current.querySelector('[aria-current]')?.focus();
  }, []);
  return (
    <div className={styles.column}>
      <Press onClick={onNew}>New {tool.words.item}</Press>
      <ul
        ref={listRef}
        className={styles.plain}
        aria-label={`Your ${tool.words.items}`}
      >
        {items.map(({ id, title, status, ready }) => (
          <li key={id}>
            <button
              type="button"
              className={styles.item}
              aria-current={id === item.id ? 'true' : undefined}
              onClick={() => onSelect(id)}
            >
              <span data-own className={styles.itemTitle}>
                {title}
              </span>
              <Status isReady={ready}>{status}</Status>
            </button>
          </li>
        ))}
      </ul>
      <div className={styles.end}>
        <h2 className={styles.groupName}>Files</h2>
        {[
          `Import ${tool.words.items}`,
          'Download backup',
          'Restore backup',
        ].map((words) => (
          <Press key={words} onClick={() => work.notHere(words)}>
            {words}
          </Press>
        ))}
      </div>
    </div>
  );
}

// The only part of the site that is always in view. The tools and the items open in
// a sheet under it, over the page. more: what is behind "...".
export default function TopBar({ toolId, work, more }) {
  const { tool, items, item } = work;
  // tools, items or null.
  const [open, setOpen] = useState(null);
  const barRef = useRef(null);
  const buttons = useRef({});

  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = ({ target }) => {
      if (!barRef.current?.contains(target)) setOpen(null);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
    };
  }, [open]);

  function close() {
    buttons.current[open]?.focus();
    setOpen(null);
  }

  const opener = (id, words) => (
    <Press
      ref={(button) => {
        buttons.current[id] = button;
      }}
      aria-expanded={open === id}
      onClick={() => setOpen(open === id ? null : id)}
    >
      {words}
    </Press>
  );

  const { words } = tool;
  const count = `${items.length} ${items.length === 1 ? words.item : words.items}`;
  return (
    <header
      ref={barRef}
      className={styles.top}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open && !event.defaultPrevented) close();
      }}
    >
      <div className={styles.bar}>
        <div className={styles.side}>
          <Link to={HOME} className={styles.site}>
            Analyst Workbench
          </Link>
          {opener('tools', 'Tools')}
          {item && opener('items', count)}
        </div>
        <p className={styles.privacy}>Your work stays on this device</p>
        <div className={`${styles.side} ${styles.right}`}>
          {item && (
            <>
              <Menu
                words="Export"
                items={['Copy as Markdown', 'Download CSV'].map((text) => ({
                  words: text,
                  onPick: () => work.notHere(text),
                }))}
              />
              <Menu name={`More for this ${words.item}`} items={more} />
            </>
          )}
        </div>
      </div>
      {open && (
        <div
          className={styles.sheet}
          role="region"
          aria-label={open === 'tools' ? 'Tools' : `Your ${words.items}`}
        >
          {open === 'tools' ? (
            <ToolSheet toolId={toolId} onGo={close} />
          ) : (
            <ItemSheet
              work={work}
              onNew={() => {
                setOpen(null);
                work.create();
              }}
              onSelect={(id) => {
                close();
                work.select(id);
                window.scrollTo(0, 0);
              }}
            />
          )}
        </div>
      )}
    </header>
  );
}
