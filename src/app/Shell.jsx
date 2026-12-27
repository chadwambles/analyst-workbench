import { useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { ShellContext } from '../components/shellState.js';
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
  const shell = useMemo(
    () => ({
      openGroups,
      toggleGroup: (id) =>
        setOpenGroups((open) =>
          open.includes(id) ? open.filter((one) => one !== id) : [...open, id],
        ),
    }),
    [openGroups],
  );

  return (
    <ShellContext value={shell}>
      <Outlet />
    </ShellContext>
  );
}
