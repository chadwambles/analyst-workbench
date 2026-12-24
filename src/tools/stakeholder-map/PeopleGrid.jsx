import { placePeople } from './logic.js';
import styles from './PeopleGrid.module.css';
import { choiceWords, isFilled, NOT_PLACED } from './values.js';

const levelsOf = ({ influence, interest }) =>
  `${choiceWords('influence', influence)} influence, ${choiceWords('interest', interest).toLowerCase()} interest`;

// R4. The four groups, worked out from influence and interest. In the page they
// are in the order of the spec, and the styles put them in their place.
// children: a button for it, and a line about the button.
export default function PeopleGrid({ map, children }) {
  const { groups, notPlaced } = placePeople(map);
  return (
    <section className={styles.map} aria-label="The map">
      <div className={styles.top}>
        <h2 className={styles.heading}>The map</h2>
        <div className={styles.share}>{children}</div>
      </div>
      <div className={styles.grid}>
        {/* Each group says the same in words of its own. */}
        <p className={`${styles.edge} ${styles.left}`} aria-hidden="true">
          Low interest
        </p>
        <p className={`${styles.edge} ${styles.right}`} aria-hidden="true">
          High interest
        </p>
        <p className={`${styles.edge} ${styles.upper}`} aria-hidden="true">
          High influence
        </p>
        <p className={`${styles.edge} ${styles.lower}`} aria-hidden="true">
          Low influence
        </p>
        {groups.map((group) => (
          <section
            key={group.id}
            className={`${styles.group} ${styles[group.id]}`}
            aria-label={group.words}
          >
            <h3 className={styles.heading}>{group.words}</h3>
            <p className={styles.levels}>{levelsOf(group)}</p>
            <p className={styles.line}>{group.line}</p>
            {group.people.length > 0 ? (
              <ul className={styles.people} aria-label={group.words}>
                {group.people.map(({ person, label }) => (
                  <li key={person.id}>
                    <span className={styles.name}>{label}</span>
                    {isFilled(person.belief) && (
                      <span className={styles.result}>
                        {choiceWords('result', person.result)}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.nobody}>Nobody</p>
            )}
          </section>
        ))}
      </div>
      {notPlaced.length > 0 && (
        <p className={styles.notPlaced}>
          {NOT_PLACED}: {notPlaced.map(({ label }) => label).join(', ')}
        </p>
      )}
    </section>
  );
}
