import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Toast from '../../../../components/Toast.jsx';
import { useLookWork } from '../useLookWork.js';
import Editor from './Editor.jsx';
import FirstScreen from './FirstScreen.jsx';
import Sidebar from './Sidebar.jsx';
import styles from './Tool.module.css';
import { useEditorPlace } from './useEditorPlace.js';
import { isPhoneNow } from './useIsPhone.js';

// The bar at the bottom says how tall it is, for what has to stay clear of it: the
// message with Undo, and whatever gets the focus.
function watchFoot(bar) {
  if (!bar) return undefined;
  const look = bar.closest('[data-look]');
  const watcher = new ResizeObserver(() =>
    look.style.setProperty('--foot', `${bar.offsetHeight}px`),
  );
  watcher.observe(bar);
  return () => {
    watcher.disconnect();
    look.style.setProperty('--foot', '0px');
  };
}

// The whole screen of a tool: the sidebar with the items, and the open one.
export default function Tool({ toolId, onBringBack }) {
  const work = useLookWork(toolId);
  const { item, items } = work;
  const { isEditorOpen, openEditor, closeEditor } = useEditorPlace();
  // Between a phone and a desktop the sidebar lies over the page when asked for.
  const [isDrawer, setIsDrawer] = useState(false);
  // What was asked for in an item that the visitor has left.
  const [past, setPast] = useState(null);
  const focus = work.focus?.id === past ? null : work.focus;
  const mainRef = useRef(null);
  const drawerRef = useRef(null);
  const drawerButton = useRef(null);
  const toastRef = useRef(null);

  function closeDrawer() {
    flushSync(() => setIsDrawer(false));
    drawerButton.current?.focus({ preventScroll: true });
  }
  function openDrawer() {
    flushSync(() => setIsDrawer(true));
    drawerRef.current.querySelector('[aria-current]')?.focus();
  }
  useEffect(() => {
    if (!isDrawer) return undefined;
    const closeOutside = ({ target, type }) => {
      // In Safari a press on a button gives the focus to the page around it.
      if (type === 'focusin' && target.contains(drawerRef.current)) return;
      if (!drawerRef.current.contains(target)) setIsDrawer(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('focusin', closeOutside);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('focusin', closeOutside);
    };
  }, [isDrawer]);

  // The top of another item, without bringing back what lies above this look.
  function toTop() {
    const look = drawerRef.current.closest('[data-look]');
    const top = look.getBoundingClientRect().top + window.scrollY;
    if (window.scrollY > top) window.scrollTo(0, top);
  }

  function select(id) {
    openEditor();
    flushSync(() => {
      setPast(work.focus?.id ?? null);
      setIsDrawer(false);
      work.select(id);
    });
    toTop();
  }
  function create() {
    openEditor();
    flushSync(() => {
      setIsDrawer(false);
      work.create();
    });
  }
  function remove() {
    setPast(work.focus?.id ?? null);
    flushSync(() => work.remove());
    if (isPhoneNow()) closeEditor();
    toTop();
    mainRef.current.focus({ preventScroll: true });
  }

  return (
    // The list counts as the main part too, since a phone shows only that at first.
    <main
      ref={mainRef}
      tabIndex={-1}
      className={styles.tool}
      data-view={item && !isEditorOpen ? 'list' : 'item'}
      data-drawer={isDrawer || undefined}
      data-empty={items.length === 0 || undefined}
    >
      <Sidebar
        ref={drawerRef}
        work={work}
        toolId={toolId}
        onSelect={select}
        onNew={create}
        onClose={closeDrawer}
      />
      <div className={styles.main}>
        {item ? (
          <Editor
            key={item.id}
            work={work}
            toolId={toolId}
            focus={focus}
            isShown={isEditorOpen}
            footRef={watchFoot}
            drawerButton={drawerButton}
            isDrawer={isDrawer}
            onDrawer={openDrawer}
            onBack={closeEditor}
            onDelete={remove}
          />
        ) : (
          <FirstScreen
            work={work}
            toolId={toolId}
            onNew={create}
            onBringBack={onBringBack}
          />
        )}
      </div>
      <div className={styles.dock}>
        <Toast ref={toastRef} toasts={work.toasts} onClose={work.closeToast} />
      </div>
    </main>
  );
}
