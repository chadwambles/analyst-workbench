// The downloads that have a page of their own, for the "Export" menu.
import { DownloadPage, DownloadPicture, DownloadSlides } from './Downloads.jsx';
import { sceneOf } from './draw/scene.js';
import { viewOf } from './shown.js';

const isShown = (timeline) => sceneOf(timeline).events.length > 0;
export const DOWNLOADS = [
  {
    words: 'Download picture',
    isShown,
    before: ({ id }) => viewOf(id),
    Show: DownloadPicture,
  },
  { words: 'Download web page', isShown, Show: DownloadPage },
  { words: 'Download slides', isShown, Show: DownloadSlides },
];
