import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { findTools } from '../../../../lib/findTools.js';
import { readyTools, tools } from '../../../../tools/registry.js';
import FindField from './FindField.jsx';
import { NONE_FOUND, sitePages, toolGroups, toolLink } from './findAndGo.js';
import { PHONE, placeAfter, useMedia, useOwnScreen } from './hooks.js';
import Press from './Press.jsx';
import Tools from './Tools.jsx';
import styles from './Home.module.css';

const soon = tools.length - readyTools.length;

const Words = ({ tool }) => (
  <>
    <span className={styles.name}>{tool.name}</span>
    <span className={styles.about}>
      {tool.description}
      {!tool.available && '. Coming soon'}
    </span>
  </>
);

const List = ({ items, name }) => (
  <ul className={styles.tools} aria-label={name}>
    {items.map((tool) => (
      <li key={tool.id}>
        {tool.available ? (
          <Link to={toolLink(tool)} className={styles.tool}>
            <Words tool={tool} />
          </Link>
        ) : (
          <span className={styles.tool}>
            <Words tool={tool} />
          </span>
        )}
      </li>
    ))}
  </ul>
);

export default function Home() {
  const isPhone = useMedia(PHONE);
  const own = useOwnScreen();
  const [chosenId, setChosenId] = useState(toolGroups[0].id);
  const [typed, setTyped] = useState('');
  const chosen = toolGroups.find(({ id }) => id === chosenId);
  const isFinding = typed.trim() !== '';
  const matches = findTools(tools, typed);
  const isAlone = isPhone && own.isOpen;
  const headingRef = useRef(null);
  const wasAlone = useRef(isAlone);
  const screenRef = useRef(null);

  useEffect(() => {
    if (isAlone === wasAlone.current) return;
    wasAlone.current = isAlone;
    if (isAlone) headingRef.current.focus();
    else screenRef.current.querySelector(`#side-${chosenId}`)?.focus();
  }, [isAlone, chosenId]);
  useLayoutEffect(() => {
    if (isAlone) window.scrollTo(0, 0);
  }, [isAlone]);

  function walk(event) {
    const place = placeAfter(
      event.key,
      toolGroups.indexOf(chosen),
      toolGroups.length,
      ['ArrowDown', 'ArrowUp'],
    );
    if (place === null) return;
    event.preventDefault();
    setChosenId(toolGroups[place].id);
    event.currentTarget.children[place].focus();
  }

  const found = (
    <section className={styles.shown} aria-label="Matching tools">
      <p role="status" className={styles.small}>
        {matches.length === 0
          ? NONE_FOUND
          : matches.length === 1
            ? '1 tool matches.'
            : `${matches.length} tools match.`}
      </p>
      <List items={matches} name="Matching tools" />
    </section>
  );

  if (isAlone) {
    return (
      <main ref={screenRef} className={styles.page} tabIndex={-1}>
        <div className={styles.bar}>
          <Press onClick={own.close}>Back</Press>
        </div>
        <div className={styles.whole}>
          <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
            {chosen.name}
          </h1>
          <List items={chosen.items} name={chosen.name} />
        </div>
      </main>
    );
  }

  return (
    <>
      {!isPhone && <Tools />}
      <main ref={screenRef} className={styles.page} tabIndex={-1}>
        {isPhone && (
          <div className={styles.bar}>
            <Tools isPhone />
          </div>
        )}
        <div className={styles.whole}>
          <div className={styles.intro}>
            <div className={styles.words}>
              <h1 className={styles.title}>
                Working tools for business analysts, data analysts and product
                owners
              </h1>
              <p>
                Small, separate tools for the documents and checks you produce
                every week. Open one, do the work, and copy or download the
                result.
              </p>
              <p className={styles.small}>
                {readyTools.length} tools are ready to use, and {soon}{' '}
                {soon === 1 ? 'is' : 'are'} coming soon. Your work stays on this
                device. There is no account and nothing is uploaded.
              </p>
            </div>
            <div className={styles.find}>
              <FindField typed={typed} onType={setTyped} />
            </div>
          </div>

          {isFinding && found}
          {!isFinding && isPhone && (
            <ul className={styles.groups}>
              {toolGroups.map(({ id, name, items }) => (
                <li key={id}>
                  <button
                    type="button"
                    id={`side-${id}`}
                    className={styles.group}
                    onClick={() => {
                      setChosenId(id);
                      own.open();
                    }}
                  >
                    <span>{name}</span>
                    <span className={styles.small}>{items.length} tools</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {!isFinding && !isPhone && (
            <div className={styles.sides}>
              <div className={styles.left}>
                <div
                  role="tablist"
                  aria-label="Tools"
                  aria-orientation="vertical"
                  className={styles.groups}
                  onKeyDown={walk}
                >
                  {toolGroups.map(({ id, name, items }) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      id={`side-${id}`}
                      aria-controls="side-tools"
                      aria-selected={id === chosenId}
                      tabIndex={id === chosenId ? 0 : -1}
                      className={styles.group}
                      onClick={() => setChosenId(id)}
                    >
                      <span>{name}</span>
                      <span className={styles.small}>{items.length}</span>
                    </button>
                  ))}
                </div>
              </div>
              <section
                id="side-tools"
                role="tabpanel"
                aria-labelledby={`side-${chosenId}`}
                className={styles.shown}
              >
                <List items={chosen.items} name={chosen.name} />
              </section>
            </div>
          )}
          <nav className={styles.pages} aria-label="More pages">
            {sitePages.map(({ path, name }) => (
              <Link key={path} to={path} className={styles.link}>
                {name}
              </Link>
            ))}
          </nav>
        </div>
      </main>
    </>
  );
}
