import Button from '../../components/Button.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { mapOf, mapText, rowsOf } from './map.js';
import styles from './TheMap.module.css';

const NAME = 'The map';

const Note = ({ children }) =>
  children && <span className={styles.note}>{children}</span>;

// Rule R10 in specs/story-map.md. The style sheet shows the table from 700px, and
// the lists below that.
export default function TheMap({ item, copy, goTo }) {
  const map = mapOf(item);
  if (map.activities.length === 0) return null;
  const story = ({ id, text }) => (
    <button
      type="button"
      className={styles.story}
      onClick={() => goTo({ row: id, part: 'release' })}
    >
      {text}
    </button>
  );
  const hasStories = map.activities.some(({ steps }) =>
    steps.some(({ stories }) => stories.length > 0),
  );
  return (
    <ResultBox
      heading={NAME}
      hint={
        hasStories &&
        'Press a story to go to its row. You can change its release there.'
      }
      actions={
        hasStories && (
          <Button variant="quiet" onClick={() => copy(mapText(item), 'map')}>
            Copy map
          </Button>
        )
      }
      note={map.notOnMap || null}
    >
      <MapTable map={map} story={story} hasStories={hasStories} />
      <MapLists map={map} story={story} />
    </ResultBox>
  );
}

function MapTable({ map, story, hasStories }) {
  // An activity without a step has a column too.
  const columns = map.activities.flatMap(({ id, steps }) =>
    steps.length > 0 ? steps : [{ id, stories: [], isEmpty: true }],
  );
  return (
    <div
      className={styles.scroll}
      // The stories take the focus. Without any, the box does, to scroll by keyboard.
      {...(!hasStories && {
        role: 'group',
        'aria-label': `${NAME}, scrolls`,
        tabIndex: 0,
      })}
    >
      <table className={styles.table} aria-label={NAME}>
        <thead>
          <tr>
            <td rowSpan={2} />
            {map.activities.map(({ id, text, note, steps }) => (
              <th
                key={id}
                scope="colgroup"
                colSpan={steps.length || 1}
                className={styles.activity}
              >
                {text}
                <Note>{note}</Note>
              </th>
            ))}
          </tr>
          <tr>
            {columns.map(({ id, text, note, isEmpty }) =>
              isEmpty ? (
                <td key={id}>
                  <Note>No steps yet</Note>
                </td>
              ) : (
                <th key={id} scope="col">
                  {text}
                  <Note>{note}</Note>
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rowsOf(map).map((release) => (
            <tr key={release.id}>
              <th scope="row">{release.text}</th>
              {columns.map(({ id, stories }) => (
                <td key={id}>
                  <div className={styles.stories}>
                    {stories
                      .filter((one) => one.release === release.id)
                      .map((one) => (
                        <div key={one.id}>{story(one)}</div>
                      ))}
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MapLists({ map, story }) {
  const releases = new Map(rowsOf(map).map(({ id, text }) => [id, text]));
  return (
    <div className={styles.lists}>
      {map.activities.map((activity) => (
        <section key={activity.id} className={styles.list}>
          <h3 className={styles.activity}>
            {activity.text}
            <Note>{activity.note}</Note>
          </h3>
          {activity.steps.length === 0 && <Note>No steps yet</Note>}
          {activity.steps.map((step) => (
            <div key={step.id} className={styles.list}>
              <h4 className={styles.step}>
                {step.text}
                <Note>{step.note}</Note>
              </h4>
              {step.stories.length > 0 && (
                <ul className={styles.stories}>
                  {step.stories.map((one) => (
                    <li key={one.id}>
                      {story(one)}
                      <Note>{releases.get(one.release)}</Note>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}
