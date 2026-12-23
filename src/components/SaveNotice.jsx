import Button from './Button.jsx';
import Notice from './Notice.jsx';
import { downloadFile } from '../lib/export.js';

const NOT_SAVED = 'Your work could not be saved.';
const NOT_SAVED_REASONS = {
  blocked: `${NOT_SAVED} This browser is blocking storage. Keep this page open.`,
  full: `${NOT_SAVED} This browser's storage is full. Keep this page open.`,
};

// work: what useSavedWork returns, with a problem to tell about. items: what
// the tool makes, such as "stories".
export default function SaveNotice({ toolId, items, work }) {
  const { reason, text } = work.problem;

  if (reason === 'damaged') {
    return (
      <Notice
        message={`Your saved ${items} could not be read. They have not been changed.`}
      >
        <Button
          variant="white"
          onClick={() =>
            downloadFile(`${toolId}-saved.txt`, text, 'text/plain')
          }
        >
          Download the saved file
        </Button>
        <Button variant="white" onClick={work.replaceSaved}>
          Start again
        </Button>
      </Notice>
    );
  }

  if (reason === 'changed') {
    return (
      <Notice message={`Your ${items} were changed in another tab.`}>
        <Button variant="white" onClick={work.loadSaved}>
          Load the newer {items}
        </Button>
        <Button variant="white" onClick={work.replaceSaved}>
          Keep what is here
        </Button>
      </Notice>
    );
  }

  return (
    <Notice
      message={NOT_SAVED_REASONS[reason] ?? `${NOT_SAVED} Keep this page open.`}
    >
      <Button variant="white" onClick={work.saveNow}>
        Try again
      </Button>
    </Notice>
  );
}
