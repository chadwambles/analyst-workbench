import {
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useSyncExternalStore,
} from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import FindTool from '../components/FindTool.jsx';
import Button from '../components/Button.jsx';
import WorkList from '../components/WorkList.jsx';
import { openedItems, whenOpened } from '../lib/back/home.js';
import { load } from '../lib/storage.js';
import { useHome } from '../lib/useHome.js';
import { isOpen, openTools } from '../tools/open.js';
import { inGroups, readyTools, toolPath, tools } from '../tools/registry.js';
import styles from './HomePage.module.css';
import { pages } from './pages.js';

const GROUPS = inGroups(tools, ({ id }) => id);

function readyWords() {
  const [ready, soon] = [readyTools.length, tools.length - readyTools.length];
  if (soon === 0) return `All ${ready} tools are ready to use.`;
  return `${ready} tools are ready to use, and ${soon} ${soon === 1 ? 'is' : 'are'} coming soon.`;
}

const PHONE = '(max-width: 699.98px)';
const listen = (call) => {
  const media = window.matchMedia(PHONE);
  media.addEventListener('change', call);
  return () => media.removeEventListener('change', call);
};
const useIsPhone = () =>
  useSyncExternalStore(listen, () => window.matchMedia(PHONE).matches);

const Words = ({ tool }) => (
  <>
    <span className={styles.name}>{tool.name}</span>
    <span className={styles.about}>
      {tool.description}
      {!tool.available && '. Coming soon'}
    </span>
  </>
);

const ToolLinks = ({ group: { id, items } }) => (
  <ul className={styles.tools} aria-labelledby={`home-${id}`}>
    {items.map((tool) => (
      <li key={tool.id}>
        {tool.available ? (
          <Link to={toolPath(tool)} className={styles.tool}>
            <Words tool={tool} />
          </Link>
        ) : (
          <div className={`${styles.tool} ${styles.soon}`}>
            <Words tool={tool} />
          </div>
        )}
      </li>
    ))}
  </ul>
);

// What the visitor opened last and their pinned tools, or nothing on a first visit.
function useWork() {
  const home = useHome();
  // A tool saves its last change when the visitor leaves it, which is after the first
  // look. Another tab can save at any time.
  const [, lookAgain] = useReducer((count) => count + 1, 0);
  useEffect(() => {
    lookAgain();
    window.addEventListener('storage', lookAgain);
    return () => window.removeEventListener('storage', lookAgain);
  }, []);
  const now = new Date();
  return {
    items: openedItems(home, load, isOpen).map(({ tool, item, title, at }) => ({
      toolId: tool,
      toolName: openTools.find(({ id }) => id === tool).name,
      id: item,
      title,
      when: whenOpened(at, now),
    })),
    pins: home.pins
      .map((pin) => openTools.find(({ id }) => id === pin))
      .filter(Boolean),
  };
}

const AllWork = () => (
  <Link to="/your-work" className={styles.all}>
    All your work
  </Link>
);

function YourWork({ items, pins }) {
  return (
    <div
      className={`${styles.yours} ${items.length > 0 && pins.length > 0 ? styles.both : ''}`}
    >
      {items.length > 0 && (
        <section aria-labelledby="home-work">
          <div className={styles.head}>
            <h2 id="home-work">Your work</h2>
            <AllWork />
          </div>
          <WorkList items={items} labelledBy="home-work" />
        </section>
      )}
      {pins.length > 0 && (
        <section aria-labelledby="home-pins">
          <div className={styles.head}>
            <h2 id="home-pins">Pinned</h2>
            {items.length === 0 && <AllWork />}
          </div>
          <ul className={styles.pins} aria-labelledby="home-pins">
            {pins.map((tool) => (
              <li key={tool.id}>
                <Link to={toolPath(tool)} className={styles.pin} data-own>
                  {tool.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function HomePage() {
  const isPhone = useIsPhone();
  const { items, pins } = useWork();
  const hasWork = items.length > 0 || pins.length > 0;
  const Brand = hasWork ? 'h1' : 'span';
  const { hash, state } = useLocation();
  const navigate = useNavigate();
  const asked = GROUPS.find(({ id }) => `#${id}` === hash);
  const chosen = asked ?? GROUPS[0];
  // On a phone a group is a page of its own.
  const isAlone = isPhone && Boolean(asked);
  const pageRef = useRef(null);
  const headingRef = useRef(null);

  const last = useRef(isAlone ? chosen.id : null);
  useLayoutEffect(() => {
    const before = last.current;
    last.current = isAlone ? chosen.id : null;
    if (last.current === before) return;
    if (isAlone) {
      window.scrollTo(0, 0);
      headingRef.current.focus({ preventScroll: true });
    } else {
      pageRef.current.querySelector(`[data-group="${before}"]`)?.focus();
    }
  }, [isAlone, chosen.id]);

  const back = () =>
    state?.fromHome ? navigate(-1) : navigate('/', { replace: true });

  function walk(event) {
    const { key, currentTarget } = event;
    const at = GROUPS.indexOf(chosen);
    const end = GROUPS.length - 1;
    const place = {
      ArrowDown: at === end ? 0 : at + 1,
      ArrowUp: at === 0 ? end : at - 1,
      Home: 0,
      End: end,
    }[key];
    if (place === undefined) return;
    event.preventDefault();
    choose(GROUPS[place].id);
    currentTarget.children[place].focus();
  }
  // Choosing one is not a page to go back to.
  const choose = (id) => navigate(`/#${id}`, { replace: true });

  const brandLine = (
    <div className={styles.line}>
      <Brand className={styles.brand}>Analyst Workbench</Brand>
      <nav aria-label="Guides and templates" className={styles.pages}>
        {[{ path: '/your-work', name: 'Your work' }, ...pages].map(
          ({ path, name }) => (
            <NavLink key={path} to={path} className={styles.page}>
              {name}
            </NavLink>
          ),
        )}
      </nav>
    </div>
  );

  if (isAlone) {
    return (
      <main ref={pageRef} tabIndex={-1} className={styles.home}>
        <div>
          <div className={styles.back}>
            <Button variant="quiet" onClick={back}>
              All tools
            </Button>
          </div>
          <h1 ref={headingRef} tabIndex={-1} id={`home-${chosen.id}`}>
            {chosen.name}
          </h1>
          <ToolLinks group={chosen} />
          <p className={`${styles.about} ${styles.end}`}>
            Your work stays on this device
          </p>
        </div>
      </main>
    );
  }

  return (
    <main ref={pageRef} tabIndex={-1} className={styles.home}>
      {brandLine}
      <div className={`${styles.whole} ${hasWork ? styles.withWork : ''}`}>
        {!hasWork && (
          <div className={styles.intro}>
            <h1>
              Working tools for business analysts, data analysts and product
              owners
            </h1>
            <p>
              Small, separate tools for the documents and checks you produce
              every week. Open one, do the work, and copy or download the
              result.
            </p>
            <p className={styles.privacy}>
              Your work stays on this device. There is no account and nothing is
              uploaded.
            </p>
            <p className={styles.about}>{readyWords()}</p>
          </div>
        )}
        <div className={styles.find}>
          <FindTool
            label="What do you need to do?"
            example="compare two versions of a file"
            under={
              hasWork &&
              'Your work stays on this device. There is no account and nothing is uploaded.'
            }
          >
            {hasWork && (
              <YourWork items={items.slice(0, isPhone ? 3 : 5)} pins={pins} />
            )}
            {isPhone ? (
              <ul className={styles.groups} aria-label="Tools">
                {GROUPS.map(({ id, name, items }) => (
                  <li key={id}>
                    <Link
                      to={`/#${id}`}
                      state={{ fromHome: true }}
                      data-group={id}
                      className={styles.group}
                    >
                      <span>{name}</span>
                      <span className={styles.about}>{items.length} tools</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <div className={styles.sides}>
                <div
                  role="tablist"
                  aria-label="Tools"
                  aria-orientation="vertical"
                  className={styles.groups}
                  onKeyDown={walk}
                >
                  {GROUPS.map(({ id, name, items }) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      id={`home-tab-${id}`}
                      aria-controls="home-tools"
                      aria-selected={id === chosen.id}
                      tabIndex={id === chosen.id ? 0 : -1}
                      className={styles.group}
                      onClick={() => choose(id)}
                    >
                      <span>{name}</span>
                      <span className={styles.about}>{items.length}</span>
                    </button>
                  ))}
                </div>
                <section
                  id="home-tools"
                  role="tabpanel"
                  aria-labelledby={`home-tab-${chosen.id}`}
                >
                  <h2 id={`home-${chosen.id}`}>{chosen.name}</h2>
                  <ToolLinks group={chosen} />
                </section>
              </div>
            )}
          </FindTool>
        </div>
        <p className={styles.made}>
          <Link to="/about">Made by Chad Wambles</Link>
        </p>
      </div>
    </main>
  );
}
