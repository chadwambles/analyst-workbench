import { createContext, useContext } from 'react';

// What the sidebar keeps while the visitor goes from page to page: the groups of
// tools that they opened, and what the site has to say about a pin: { id, message,
// isProblem } or null. Nothing is saved. Shell.jsx holds it.
export const ShellContext = createContext({
  openGroups: [],
  toggleGroup() {},
  note: null,
  say() {},
  closeNote() {},
});
export const useShell = () => useContext(ShellContext);
