import { useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import DropLayer from '../components/DropLayer.jsx';
import { ShellContext } from '../components/shellState.js';
import { newId } from '../lib/ids.js';
import { useWholeFocus } from '../lib/useWholeFocus.js';
import { findMeta } from './meta.js';

// Around every page. The sidebar is part of the page itself, see Workspace.
export default function Shell() {
  useWholeFocus();
  const { pathname } = useLocation();

  // A page that isn't in the list, such as "Page not found", sets its own.
  useEffect(() => {
    const page = findMeta(pathname);
    if (page) document.title = page.title;
  }, [pathname]);

  // Only the groups that the visitor opened. Nothing is saved.
  const [openGroups, setOpenGroups] = useState([]);
  // Only on the page where it happened.
  const [said, setSaid] = useState(null);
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
      <Outlet />
      <DropLayer say={shell.say} closeNote={shell.closeNote} />
    </ShellContext>
  );
}
