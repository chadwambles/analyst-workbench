import { useId, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import styles from './CategoryCleaner.module.css';
import { groupChosen, groupsOf, keepRest, withoutGroup } from './groups.js';
import { hasGroup, withCount } from './spellings.js';
import { accept, acceptLetters, keepApart, suggestionsOf } from './suggest.js';

const MOST_SUGGESTIONS = 20;
const MOST_BOXES = 100;
const SEARCH_FROM = 11;

const WHY = {
  letters: 'The same letters.',
  typing:
    'Almost the same letters. Look closely, because it can be something else.',
};

// The pressed button goes, so the focus goes to what comes next.
function changeAndGoOn({ item, change }, work) {
  flushSync(() => change(work));
  const next = ['suggestions', 'by-hand', 'lookup']
    .map((part) =>
      document.querySelector(`[data-field-id="${item.id}-${part}"]`),
    )
    .find(Boolean);
  next?.focus();
}

// R9 and R10.
export function Suggestions(props) {
  const { item } = props;
  const all = suggestionsOf(item);
  if (all.length === 0) return null;
  const rows = new Map(item.spellings.map((row) => [row.id, row]));
  const more = all.length - MOST_SUGGESTIONS;
  return (
    <ResultBox
      heading="Suggestions"
      hint={
        "These spellings look alike. The tool compares letters, and doesn't know what a word means. You decide if they are the same thing."
      }
      actions={
        all.filter(({ why }) => why === 'letters').length > 1 && (
          <Button
            variant="quiet"
            onClick={() => changeAndGoOn(props, acceptLetters)}
          >
            Group all with the same letters
          </Button>
        )
      }
    >
      <ul className={styles.list}>
        {all.slice(0, MOST_SUGGESTIONS).map((one, index) => (
          <li key={one.ids[0]} className={styles.suggestion}>
            <p>{one.ids.map((id) => withCount(rows.get(id))).join(', ')}</p>
            <p className={styles.why}>
              {!one.isNew && `Looks like the group "${one.group}". `}
              {WHY[one.why]}
            </p>
            <div className={styles.buttons}>
              <Button
                variant="quiet"
                data-field-id={
                  index === 0 ? `${item.id}-suggestions` : undefined
                }
                onClick={() => changeAndGoOn(props, (own) => accept(own, one))}
              >
                Group as {one.group}
              </Button>
              <Button
                variant="quiet"
                aria-label={`Keep apart: ${one.group}`}
                onClick={() =>
                  changeAndGoOn(props, (own) => keepApart(own, one))
                }
              >
                Keep apart
              </Button>
            </div>
          </li>
        ))}
      </ul>
      {more > 0 && <p>And {more} more after these.</p>}
    </ResultBox>
  );
}

function Boxes(props) {
  const { item, sayFailed } = props;
  const [ticked, setTicked] = useState([]);
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const listId = useId();
  const rows = withoutGroup(item);
  const chosen = rows.filter(({ id }) => ticked.includes(id));
  const hasSearch = rows.length >= SEARCH_FROM;
  const wanted = hasSearch ? search.trim().toLowerCase() : '';
  const found = rows.filter(({ spelling }) =>
    spelling.toLowerCase().includes(wanted),
  );
  const more = found.length - MOST_BOXES;

  function group() {
    if (chosen.length === 0) return sayFailed('Choose at least one spelling.');
    sayFailed('');
    const ids = chosen.map(({ id }) => id);
    setTicked([]);
    setName('');
    setSearch('');
    changeAndGoOn(props, (own) => groupChosen(own, ids, name));
  }
  return (
    <ResultBox
      heading="In no group yet"
      hint="Choose the ones that are the same thing, such as NY and New York."
      actions={
        <Button
          variant="quiet"
          onClick={() => {
            sayFailed('');
            changeAndGoOn(props, keepRest);
          }}
        >
          Keep the rest as they are
        </Button>
      }
    >
      {hasSearch && (
        <label className={styles.field}>
          <span className={styles.label}>Find a spelling</span>
          <input
            type="text"
            className={styles.text}
            autoComplete="off"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
      )}
      <ul className={styles.boxes}>
        {found.slice(0, MOST_BOXES).map((row, index) => (
          <li key={row.id}>
            <label className={styles.box}>
              <input
                type="checkbox"
                data-field-id={index === 0 ? `${item.id}-by-hand` : undefined}
                checked={ticked.includes(row.id)}
                onChange={(event) => {
                  const { checked } = event.target;
                  setTicked((ids) =>
                    checked
                      ? [...ids, row.id]
                      : ids.filter((id) => id !== row.id),
                  );
                }}
              />
              <span>{withCount(row)}</span>
            </label>
          </li>
        ))}
      </ul>
      {found.length === 0 && <p>No spelling has that in it.</p>}
      {more > 0 && <p>And {more} more. Use the search to find them.</p>}
      <label className={styles.field}>
        <span className={styles.label}>Name of the group</span>
        <input
          type="text"
          className={styles.text}
          autoComplete="off"
          maxLength={200}
          list={listId}
          placeholder="optional"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <datalist id={listId}>
          {groupsOf(item).map((one) => (
            <option key={one.name} value={one.name} />
          ))}
        </datalist>
      </label>
      <div className={styles.buttons}>
        <Button variant="quiet" onClick={group}>
          Group the chosen ones
        </Button>
        {chosen.length > 0 && <p>{chosen.length} chosen.</p>}
      </div>
    </ResultBox>
  );
}

// R11.
export function ByHand(props) {
  const { item } = props;
  if (item.spellings.every(hasGroup) || withoutGroup(item).length === 0) {
    return null;
  }
  return <Boxes key={item.id} {...props} />;
}
