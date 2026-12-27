import { createContext, useContext } from 'react';

// What the sidebar keeps while the visitor goes from page to page: the groups of
// tools that they opened. Nothing is saved. Shell.jsx holds it.
export const ShellContext = createContext({
  openGroups: [],
  toggleGroup() {},
});
export const useShell = () => useContext(ShellContext);
