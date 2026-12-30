import { useEffect, useRef } from 'react';

// The places on the page that take a dropped file, for DropLayer. A tool is one, and
// each OpenCsv inside it is another.
const places = new Set();

export const allPlaces = () => [...places].map(({ current }) => current);

// place: { words, take, limit, box, items, isOwn, hasItems, takes }.
// words: what the layer says there. take: gets { id, status, text, name }, as from a
// FileButton. limit: the most bytes. box: a ref, for a place that is a part of the
// page. Without it, it is the whole page. items, isOwn, hasItems: for the message about a
// backup, see toolBackup and backupIn. takes(text): whether it is another file that this
// tool reads, such as one of another program. read(file, limit): for a place that takes
// a file that isn't text. It gets every file, and take gets what read gives. refuse(file):
// for the whole page, what to say about a file that it can't read, or nothing.
export function useDropPlace(place) {
  const latest = useRef(place);
  useEffect(() => {
    latest.current = place;
  });
  useEffect(() => {
    places.add(latest);
    return () => places.delete(latest);
  }, []);
}
