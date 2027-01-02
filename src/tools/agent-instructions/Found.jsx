import FoundToKeep from '../../components/FoundToKeep.jsx';
import styles from './AgentInstructions.module.css';
import {
  actionFor,
  findingsOf,
  goToFound,
  isFullOfReasons,
  placeOf,
  setReason,
  sheet,
  withoutOldReasons,
} from './logic.js';
import { FINDINGS } from './names.js';

const { limit: most, parts } = sheet.tables.keeps;
const FULL = `No more can be added. The limit is ${most} reasons for one instruction set.`;

export function OnlyWords() {
  return (
    <p className={styles.hint}>
      The tool only knows a list of words. Read the other steps yourself: can
      each one be undone?
    </p>
  );
}

// R9: findings 2 to 8. The first one is under its step and in the bar.
export default function Found({ item, change, tidy, goTo, sayFailed }) {
  const all = findingsOf(item);
  const missing = all.filter(({ id }) => id === 'stop').length;
  // What stops every file comes first.
  const findings = all
    .filter(({ id }) => id !== 'stop')
    .sort((one, other) => one.canKeep - other.canKeep)
    .map((found) => {
      const { id, at, words, canKeep } = found;
      const place = placeOf(item, found);
      const isHere = at === '';
      return {
        ...found,
        name: FINDINGS[id].name,
        // The words of the tool, and not a piece of the visitor's text.
        words: undefined,
        end: isHere ? '' : place[0].toUpperCase() + place.slice(1),
        says: canKeep
          ? words
          : `${words} While it is here, none of the three files is made. A CSV, a copy as Markdown and a backup do have it.`,
        action: !isHere && actionFor(item, found),
        goTo: goToFound(found),
      };
    });
  return (
    <FoundToKeep
      key={item.id}
      id={item.id}
      findings={findings}
      whenEmpty={
        missing > 0
          ? `These rules see no stop yet for ${missing} ${missing === 1 ? 'step' : 'steps'}. See "The steps". They found nothing else.`
          : "These rules found nothing. Try it with something that can't go wrong first."
      }
      note="These are written rules, not AI. Nothing here is sent anywhere."
      example="such as the step before it says which ones"
      limit={parts.why.limit}
      goTo={goTo}
      onReason={(found, why) => {
        if (why !== '' && found.reason === '' && isFullOfReasons(item))
          return sayFailed(FULL);
        return change((own) => setReason(own, found, why));
      }}
      onForget={() =>
        withoutOldReasons(item) !== item && tidy(withoutOldReasons)
      }
    />
  );
}
