import { createContext, use, useEffect, useId } from 'react';

// The rows of an item where the tool found something, for the sign after their
// numbers. SheetTool holds them, FoundList hands them over, ChecksTable shows them.
// value: { ids: a Set, report(listId, [row id]) }
const NONE = new Set();
export const FoundRowsContext = createContext({ ids: NONE, report() {} });

export const useFoundRows = () => use(FoundRowsContext).ids;

export function useReportFound(rowIds) {
  const { report } = use(FoundRowsContext);
  const listId = useId();
  const ids = rowIds.join(' ');
  useEffect(() => {
    report(listId, ids.split(' ').filter(Boolean));
    return () => report(listId, []);
  }, [report, listId, ids]);
}
