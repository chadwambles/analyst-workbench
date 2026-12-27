import { useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { pages } from '../app/pages.js';
import Button from './Button.jsx';
import FindTool from './FindTool.jsx';
import styles from './Sidebar.module.css';
import ToolList from './ToolList.jsx';

// What every page ends with, or the sidebar beside it.
// as: 'footer' at the end of the page itself.
export function Foot({ as: Part = 'div' }) {
  return (
    <Part className={styles.foot}>
      <nav aria-label="Guides and templates" className={styles.pages}>
        {[...pages, { path: '/about', name: 'Made by Chad Wambles' }].map(
          ({ path, name }) => (
            <NavLink key={path} to={path} className={styles.page}>
              {name}
            </NavLink>
          ),
        )}
      </nav>
      <p className={styles.privacy}>Your work stays on this device</p>
    </Part>
  );
}

// Beside every page but the home page: the way to all tools, and the visitor's
// items. tool: the open one, or nothing on a page that belongs to no tool. items: an
// ItemList. itemsLabel: such as "Your logs". backLabel: "Back to your logs".
// hasFoot: without it, the page ends with the Foot.
// isPage: on a phone it is a page of its own, before an item is opened. notice: what
// that page shows on top.
export default function Sidebar({
  ref,
  itemsRef,
  tool,
  showsTools: startsWithTools,
  items,
  itemsLabel,
  backLabel,
  isPage,
  notice,
  isDrawer,
  hasFoot,
  onClose,
}) {
  // The tools show until the visitor chooses one, also the one that is open already.
  const { key } = useLocation();
  const [askedOn, setAskedOn] = useState(null);
  const asked = askedOn === key;
  const showsTools = startsWithTools || asked;
  return (
    <div
      ref={ref}
      className={styles.sidebar}
      role={isPage ? 'main' : 'complementary'}
      aria-label={isPage ? undefined : 'Sidebar'}
      tabIndex={-1}
      data-on-ground
      data-sidebar
    >
      <div className={styles.brandLine}>
        <Link to="/" className={styles.brand}>
          Analyst Workbench
        </Link>
        {isDrawer && (
          <Button variant="quiet" onClick={onClose}>
            Close
          </Button>
        )}
      </div>
      {notice && <div className={styles.notice}>{notice}</div>}
      <div className={styles.body}>
        <FindTool onLeave={onClose}>
          {!startsWithTools && (
            <div className={styles.toolLine}>
              {/* Every page has one heading of the first level. */}
              {isPage ? (
                <h1 className={styles.toolName}>{tool?.name}</h1>
              ) : (
                <p className={styles.toolName}>{tool?.name}</p>
              )}
              <Button
                variant="quiet"
                aria-expanded={items ? undefined : asked}
                onClick={() => setAskedOn(asked ? null : key)}
              >
                {asked && items ? backLabel : 'All tools'}
              </Button>
            </div>
          )}
          {showsTools && (
            <div className={styles.scroll} data-scrolls tabIndex={-1}>
              <ToolList current={tool?.id} />
            </div>
          )}
          {items && (
            <section
              ref={itemsRef}
              tabIndex={-1}
              aria-label={itemsLabel}
              className={styles.items}
              hidden={showsTools}
              // Over the page, it has done its work once an item is chosen.
              onClick={({ target }) => {
                if (isDrawer && target.closest('[data-item]')) onClose();
              }}
            >
              {items}
            </section>
          )}
        </FindTool>
      </div>
      {hasFoot && <Foot />}
    </div>
  );
}
