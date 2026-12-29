import { createElement, lazy } from 'react';
import { saveAll } from '../lib/savedWork.js';
import { NotLoaded } from './NotLoaded.jsx';

export const UNSAVED =
  "Your work could not be saved, so copy or download it first. This part didn't load. Refresh the page after that to try again.";

// Goes back to the page that is still there. Set by the Shell.
let stay = () => {};
export const onStay = (call) => {
  stay = call;
};

// A page of the site, loaded when someone opens it. When that doesn't work, a page with
// work that can't be saved stays, because leaving it would lose the work.
export function page(load) {
  let part;
  const start = () =>
    lazy(async () => {
      try {
        return await load();
      } catch {
        if (!saveAll()) {
          stay(UNSAVED);
          // React remembers this answer, and the next press has to ask again.
          part = start();
        }
        return { default: NotLoaded };
      }
    });
  part = start();
  return () => createElement(part);
}
