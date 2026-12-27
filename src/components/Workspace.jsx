import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { flushSync } from 'react-dom';
import { useLocation, useNavigationType } from 'react-router';
import { focusPage } from '../lib/focusPage.js';
import { withOpened } from '../lib/back/home.js';
import { changeHome } from '../lib/useHome.js';
import { toolAt, toolPath, tools } from '../tools/registry.js';
import Button from './Button.jsx';
import { Counts } from './NextBar.jsx';
import Notice from './Notice.jsx';
import { useShell } from './shellState.js';
import Sidebar, { Foot } from './Sidebar.jsx';
import styles from './Workspace.module.css';

const ONE_COLUMN = '(max-width: 699.98px)';
const NO_SIDEBAR = '(max-width: 1099.98px)';
// How long an item is on the page before it counts as opened.
const OPENED_AFTER = 400;

function countOpened(waiting) {
  if (!waiting.current) return;
  const { tool, item } = waiting.current;
  waiting.current = null;
  const at = new Date().toISOString();
  changeHome((home) => withOpened(home, tool, item, at));
}

function useMedia(query) {
  const listen = useCallback(
    (call) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', call);
      return () => media.removeEventListener('change', call);
    },
    [query],
  );
  return useSyncExternalStore(listen, () => window.matchMedia(query).matches);
}

// Every page but the home page: the sidebar, and the page beside it.
//
// title names the page for screen readers when no heading shows on screen.
// items: an ItemList, for a tool with some. itemsLabel, backLabel: "Your logs" and
// "Back to your logs". editorOpen only matters under 700px, where either the items or
// the open one shows.
// notice goes above the page, or above the items where those are a page of their own. heading: a TitleField. actions: the buttons beside it.
// editor: the page itself. counts: of the item, see NextBar. bar: a NextBar.
// editorRef: on everything between the notice and the bar. pageRef: on the <main>.
export default function Workspace({
  title,
  notice: own,
  items,
  itemsLabel,
  heading,
  actions,
  editor,
  counts,
  bar,
  editorRef,
  pageRef,
  editorOpen = false,
  onBack,
  backLabel,
}) {
  const { note, closeNote } = useShell();
  const notice = note?.isProblem ? (
    <>
      <Notice key={note.id} takeFocus message={note.message}>
        {note.link && (
          <Button variant="quiet" to={note.link.to} onClick={closeNote}>
            {note.link.words}
          </Button>
        )}
        <Button variant="quiet" onClick={closeNote}>
          Close
        </Button>
      </Notice>
      {own}
    </>
  ) : (
    own
  );
  const isPhone = useMedia(ONE_COLUMN);
  const isNarrow = useMedia(NO_SIDEBAR);
  const { pathname } = useLocation();
  // Its guide belongs to the tool, but shows no work of the visitor.
  const tool = tools.find((one) =>
    `${pathname}/`.startsWith(`${toolPath(one)}/`),
  );
  const isPlain = tool ? pathname === `${toolPath(tool)}/guide` : !items;

  // The item on the page, for "Your work" on the home page. Not a sample, and not the
  // import, which has no title.
  const ownTool = toolAt(pathname)?.id;
  const isShown = ownTool && heading && (!isPhone || editorOpen);
  const shown = isShown ? items?.props.selectedId : undefined;
  const waiting = useRef(null);
  useEffect(() => {
    // One that was there for a moment, on the way to another or to the list, was not
    // opened by anyone.
    waiting.current = shown ? { tool: ownTool, item: shown } : null;
    if (!shown) return undefined;
    const timer = setTimeout(() => countOpened(waiting), OPENED_AFTER);
    return () => clearTimeout(timer);
  }, [ownTool, shown]);
  // Who leaves sooner has opened it too.
  useEffect(() => {
    const leave = () => countOpened(waiting);
    window.addEventListener('pagehide', leave);
    return () => {
      window.removeEventListener('pagehide', leave);
      leave();
    };
  }, []);

  const sidebarRef = useRef(null);
  const itemsRef = useRef(null);
  const columnRef = useRef(null);
  const wasOpen = useRef(editorOpen);
  const returnTo = useRef(null);

  // When one column replaces the other, keyboard focus has to follow.
  useLayoutEffect(() => {
    if (wasOpen.current === editorOpen) return;
    wasOpen.current = editorOpen;
    const itemsColumn = itemsRef.current;
    if (!itemsColumn) return;

    if (editorOpen) {
      if (!window.matchMedia(ONE_COLUMN).matches) return;
      const active = document.activeElement;
      returnTo.current = itemsColumn.contains(active) ? active : itemsColumn;
      // What opened inside, such as the import, can ask for the focus.
      const column = columnRef.current;
      (column.querySelector('[data-takes-focus]') ?? column).focus();
    } else if (returnTo.current) {
      const target = returnTo.current;
      returnTo.current = null;
      (target.isConnected ? target : itemsColumn).focus();
    }
  }, [editorOpen]);

  // Where there is no room beside the page, the sidebar lies over it when asked for,
  // on the visit it was opened on.
  const { key } = useLocation();
  const [openedOn, setOpenedOn] = useState(null);
  const isDrawer = openedOn === key && !(isPhone && items);
  const drawerButton = useRef(null);
  function openDrawer() {
    flushSync(() => setOpenedOn(key));
    const sidebar = sidebarRef.current;
    const first =
      sidebar.querySelector('[aria-current]') ?? sidebar.querySelector('input');
    first.focus();
  }
  function closeDrawer() {
    if (!isDrawer) return;
    flushSync(() => setOpenedOn(null));
    drawerButton.current?.focus({ preventScroll: true });
  }
  useEffect(() => {
    if (!isDrawer) return undefined;
    const closeOutside = ({ target, type }) => {
      // In Safari a press on a button gives the focus to the page around it.
      if (type === 'focusin' && target.contains(sidebarRef.current)) return;
      if (!sidebarRef.current.contains(target)) setOpenedOn(null);
    };
    const closeOnEscape = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      flushSync(() => setOpenedOn(null));
      drawerButton.current?.focus({ preventScroll: true });
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isDrawer]);

  // The link that was pressed is gone with the page it was on, so the focus goes to the
  // new one. After Back it stays where the browser puts it.
  const way = useNavigationType();
  useEffect(() => {
    if (way !== 'POP' && document.activeElement === document.body) focusPage();
  }, [key, way]);

  const isList = Boolean(items) && !editorOpen;
  const isListPage = isPhone && isList;
  // When the list takes the place of the <main> that has the focus, it gets that too.
  useLayoutEffect(() => {
    if (isListPage && document.activeElement?.matches('main'))
      sidebarRef.current.focus({ preventScroll: true });
  }, [isListPage]);
  // A tool without items has the start of the sidebar on top, and its foot at the end.
  const isSplit = !items && !isPlain;

  const page = (
    <div ref={editorRef} className={styles.page}>
      {(!isSplit || heading || actions) && (
        <div className={styles.top}>
          {!isSplit && (
            <div className={styles.back}>
              {items && isPhone ? (
                <Button variant="quiet" onClick={onBack}>
                  {backLabel}
                </Button>
              ) : (
                <Button
                  ref={drawerButton}
                  variant="quiet"
                  aria-expanded={isDrawer}
                  onClick={isDrawer ? closeDrawer : openDrawer}
                >
                  {itemsLabel ?? 'All tools'}
                </Button>
              )}
            </div>
          )}
          {heading && <div className={styles.heading}>{heading}</div>}
          {actions && <div className={styles.actions}>{actions}</div>}
          {!bar && !isSplit && (
            <p className={styles.privacy}>Your work stays on this device</p>
          )}
        </div>
      )}
      {editor}
      {counts && (
        <div className={styles.counts}>
          <Counts counts={counts} />
        </div>
      )}
    </div>
  );

  return (
    <div
      className={`${styles.workspace} ${isList ? styles.isList : ''} ${isSplit ? styles.split : ''} ${isDrawer ? styles.drawer : ''}`}
    >
      <Sidebar
        ref={sidebarRef}
        itemsRef={itemsRef}
        tool={tool}
        showsTools={isPlain}
        items={items}
        itemsLabel={itemsLabel}
        backLabel={backLabel}
        isPage={isListPage}
        notice={isListPage && notice}
        isDrawer={isDrawer}
        hasFoot={!isSplit || !isNarrow}
        onClose={closeDrawer}
      />
      <main ref={pageRef} tabIndex={-1} className={styles.main}>
        {title && <h1 className={styles.title}>{title}</h1>}
        {notice && !isListPage && <div className={styles.notice}>{notice}</div>}
        {items ? (
          <section
            ref={columnRef}
            tabIndex={-1}
            aria-label="Editor"
            className={styles.column}
          >
            {page}
          </section>
        ) : (
          page
        )}
        {bar}
      </main>
      {isSplit && isNarrow && <Foot as="footer" />}
    </div>
  );
}
