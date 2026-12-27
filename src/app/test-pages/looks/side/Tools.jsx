import { useState } from 'react';
import { Link } from 'react-router';
import { findTools } from '../../../../lib/findTools.js';
import { tools } from '../../../../tools/registry.js';
import { lookPath } from '../names.js';
import FindField from './FindField.jsx';
import { NONE_FOUND, sitePages, toolGroups, toolLink } from './findAndGo.js';
import { usePopover } from './hooks.js';
import styles from './Tools.module.css';

const HomeSign = () => (
  <svg className={styles.sign} viewBox="0 0 20 20" aria-hidden="true">
    <path d="M3 9.5 10 3.5l7 6V17h-4.5v-4.5h-5V17H3Z" />
  </svg>
);

const ToolsSign = () => (
  <svg className={styles.sign} viewBox="0 0 20 20" aria-hidden="true">
    <path d="M3.5 5h13M3.5 10h13M3.5 15h13" />
  </svg>
);

const Row = ({ tool, current, onLeave }) => (
  <li>
    {tool.available ? (
      <Link
        to={toolLink(tool)}
        className={styles.row}
        aria-current={tool.id === current ? 'page' : undefined}
        onClick={onLeave}
      >
        {tool.name}
      </Link>
    ) : (
      <span className={styles.row}>
        {tool.name}
        <span className={styles.count}>Coming soon</span>
      </span>
    )}
  </li>
);

// Every tool, over the page. The heading of the open tool is open at the start.
function ToolList({ current, onLeave }) {
  const [typed, setTyped] = useState('');
  const [opened, setOpened] = useState(
    () =>
      toolGroups.find(({ items }) => items.some(({ id }) => id === current))
        ?.id,
  );
  const matches = findTools(tools, typed);
  const rows = (items) =>
    items.map((tool) => <Row key={tool.id} {...{ tool, current, onLeave }} />);

  return (
    <div className={styles.over}>
      <div className={styles.top}>
        <FindField typed={typed} onType={setTyped} autoFocus />
      </div>
      <div className={styles.lists}>
        {typed.trim() ? (
          <>
            <ul className={styles.rows} aria-label="Matching tools">
              {rows(matches)}
            </ul>
            <p role="status" className={styles.none}>
              {matches.length === 0 && NONE_FOUND}
            </p>
          </>
        ) : (
          <ul className={styles.rows}>
            <li className={styles.home}>
              <Link to={lookPath('side', 'home')} className={styles.row}>
                Home
              </Link>
            </li>
            {toolGroups.map(({ id, name, items }) => (
              <li key={id}>
                <button
                  type="button"
                  className={styles.heading}
                  aria-expanded={opened === id}
                  onClick={() => setOpened(opened === id ? undefined : id)}
                >
                  <span>{name}</span>
                  <span className={styles.count}>{items.length}</span>
                </button>
                {opened === id && (
                  <ul className={`${styles.rows} ${styles.inner}`}>
                    {rows(items)}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <ul className={`${styles.rows} ${styles.pages}`}>
        {sitePages.map(({ path, name }) => (
          <li key={path}>
            <Link to={path} className={styles.row}>
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

// The narrow strip on the left. On a phone, one button in the top bar.
export default function Tools({ current, isPhone }) {
  const { isOpen, boxRef, close, toggle, onKeyDown } = usePopover();
  return (
    <nav
      ref={boxRef}
      className={isPhone ? styles.phone : styles.strip}
      aria-label="Tools"
      data-tinted
      onKeyDown={onKeyDown}
    >
      {!isPhone && (
        <Link
          to={lookPath('side', 'home')}
          className={styles.place}
          aria-current={current ? undefined : 'page'}
        >
          <HomeSign />
          Home
        </Link>
      )}
      <button
        type="button"
        className={styles.place}
        aria-expanded={isOpen}
        onClick={toggle}
      >
        <ToolsSign />
        Tools
      </button>
      {isOpen && <ToolList current={current} onLeave={close} />}
    </nav>
  );
}
