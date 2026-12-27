import { useState } from 'react';
import { Link } from 'react-router';
import { about, measures } from './about.js';
import counts from './counts.json';
import { looks, lookPath, screens } from './names.js';
import styles from './LooksPage.module.css';

const pictures = import.meta.glob('./pictures/*.png', {
  eager: true,
  import: 'default',
  query: '?url',
});
const pictureOf = (look, screen, size) =>
  pictures[`./pictures/${look}-${screen}-${size}.png`];

function Counts({ screen }) {
  return (
    <div
      className={styles.scroll}
      role="group"
      aria-label="Counts, scrolls"
      tabIndex={0}
    >
      <table className={styles.table}>
        <thead>
          <tr>
            <th scope="col">One screen, 1440 by 900</th>
            {looks.map(({ id, name }) => (
              <th key={id} scope="col">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {measures.map(([id, name]) => (
            <tr key={id}>
              <th scope="row">{name}</th>
              {looks.map((look) => (
                <td key={look.id}>{counts[look.id][screen.id][id]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Where to start: today's look beside the three new ones.
export default function LooksPage() {
  const [screenId, setScreenId] = useState('risk-log');
  const screen = screens.find(({ id }) => id === screenId);
  return (
    <main className={styles.page}>
      <h1>Three calmer looks</h1>
      <p className={styles.text}>
        Open any of them and use it. The rules and samples are the real ones,
        with one long sample added to try many rows. What you change in a new
        look lasts until you leave that screen, and import, export and backup do
        nothing there. The dark bar on top switches the look and keeps the
        screen.
      </p>

      <section className={styles.words} aria-label="Recommendation">
        <h2>Recommendation: 2. Unfold, with two parts of 3</h2>
        <p className={styles.text}>
          Unfold shows 12 risks on one screen, against 4 today. You type in the
          row itself, and your other logs stay in view. It fits more because two
          details of a risk wait until you open its row. Side by side shows 14
          and has the fewest things to press in a tool, but you can’t type in
          its table. Page shows every detail and has the least around your
          words, but fits only 3.
        </p>
        <p className={styles.text}>
          From Side by side, take the home page. Unfold’s own has all 54 tools
          in view, with more to press than today. Side by side shows one group
          at a time. Take also the diagram beside the steps of the process map.
        </p>
        <p className={styles.text}>
          The numbers are measured. That Unfold is the best trade is my
          judgment, and nobody has tried it yet. Which typeface and color you
          like is only taste, and any of them can go with any layout.
        </p>
      </section>

      <div className={styles.tabs} role="group" aria-label="Screen to compare">
        {screens.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            className={styles.tab}
            aria-pressed={id === screenId}
            onClick={() => setScreenId(id)}
          >
            {name}
          </button>
        ))}
      </div>

      {looks.map(({ id, name }) => (
        <section key={id} className={styles.look} aria-label={name}>
          <div className={styles.words}>
            <h2>{name}</h2>
            {about[id] && (
              <>
                <p>{about[id].idea}</p>
                <p>
                  <strong>Gives up:</strong> {about[id].givesUp}
                </p>
                <p>
                  <strong>Suits:</strong> {about[id].suits}
                </p>
              </>
            )}
            <p>
              <Link to={lookPath(id, screenId)}>
                Open {screen.name.toLowerCase()} in this look
              </Link>
            </p>
          </div>
          <Link to={lookPath(id, screenId)} className={styles.desktop}>
            <img
              src={pictureOf(id, screenId, 'desktop')}
              alt={`${screen.name}, ${name}, on a desktop`}
              width={1440}
              height={900}
            />
          </Link>
          <Link to={lookPath(id, screenId)} className={styles.phone}>
            <img
              src={pictureOf(id, screenId, 'phone')}
              alt={`${screen.name}, ${name}, on a phone`}
              width={390}
              height={844}
            />
          </Link>
        </section>
      ))}

      <h2>Counts for {screen.name.toLowerCase()}</h2>
      <Counts screen={screen} />
      <p className={styles.text}>
        Counted with the first sample open and no row opened. In looks 2 and 3 a
        press on any words in a row opens it too, and only the row’s number is
        counted for that.
      </p>
    </main>
  );
}
