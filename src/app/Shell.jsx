import { useEffect, useMemo, useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router';
import DropLayer from '../components/DropLayer.jsx';
import { ShellContext } from '../components/shellState.js';
import { newId } from '../lib/ids.js';
import { useWholeFocus } from '../lib/useWholeFocus.js';
import { toolAt } from '../tools/registry.js';
import { findMeta } from './meta.js';
import { Boundary } from './NotLoaded.jsx';
import { onStay } from './page.js';

// Around every page. The sidebar is part of the page itself, see Workspace.
export default function Shell() {
  useWholeFocus();
  const location = useLocation();
  const { pathname } = location;

  // A page that isn't in the list, such as "Page not found", sets its own.
  useEffect(() => {
    const page = findMeta(pathname);
    if (page) document.title = page.title;
  }, [pathname]);

  // Only on the page where it happened.
  const [said, setSaid] = useState(null);

  // A page that didn't load, while the one before it has work that isn't saved.
  const navigate = useNavigate();
  const shown = useRef(location);
  useEffect(() => {
    shown.current = location;
  }, [location]);
  useEffect(() => {
    onStay((message) => {
      const { pathname: path, state } = shown.current;
      navigate(path, { replace: true, state });
      setSaid({ id: newId(), message, isProblem: true, path });
    });
  }, [navigate]);

  // Only the groups that the visitor opened. Nothing is saved.
  const [openGroups, setOpenGroups] = useState([]);
  const shell = useMemo(
    () => ({
      note: said?.path === pathname ? said : null,
      // link: { to, words }, for a problem that another page can help with.
      say: (message, isProblem = false, link) =>
        setSaid({ id: newId(), message, isProblem, link, path: pathname }),
      closeNote: () => setSaid(null),
      openGroups,
      toggleGroup: (id) =>
        setOpenGroups((open) =>
          open.includes(id) ? open.filter((one) => one !== id) : [...open, id],
        ),
    }),
    [openGroups, said, pathname],
  );

  return (
    <ShellContext value={shell}>
      <Boundary key={pathname} hasWork={Boolean(toolAt(pathname))}>
        <Outlet />
      </Boundary>
      <DropLayer say={shell.say} closeNote={shell.closeNote} />
    </ShellContext>
  );
}
