import styles from './FinishedCard.module.css';
import { amountWords, calculationWords, changeWords } from './logic.js';

const NOT_GIVEN = 'Not given yet';

function Given({ text }) {
  return text?.trim() ? (
    text
  ) : (
    <span className={styles.empty}>{NOT_GIVEN}</span>
  );
}

function Amount({ label, amount, when, date }) {
  return (
    <div className={styles.amount}>
      <dt className={styles.label}>{label}</dt>
      <dd>
        <span className={amount ? styles.number : styles.empty}>
          {amount ?? NOT_GIVEN}
        </span>
        <span className={styles.date}>
          {when}: <Given text={date} />
        </span>
      </dd>
    </div>
  );
}

// R5. The card, filled in from the fields.
export default function FinishedCard({ card }) {
  const change = changeWords(card);
  const rows = [
    ['How it is worked out', calculationWords(card)],
    ['Left out', card.leftOut],
    ['Source', card.source],
    ['Owner', card.owner],
    ['What could get worse', card.watch],
  ];
  return (
    <section className={styles.section} aria-label="Finished card">
      <h2 className={styles.heading}>Finished card</h2>
      <div className={styles.card}>
        <h3 className={styles.title}>{card.title}</h3>
        <dl className={styles.amounts}>
          <Amount
            label="Baseline"
            amount={amountWords(card, 'baseline')}
            when="From"
            date={card.baselineFrom}
          />
          <Amount
            label="Target"
            amount={amountWords(card, 'target')}
            when="By"
            date={card.targetBy}
          />
        </dl>
        {change && <p className={styles.change}>{change}</p>}
        <dl className={styles.rows}>
          {rows.map(([label, text]) => (
            <div key={label} className={styles.row}>
              <dt className={styles.label}>{label}</dt>
              <dd>
                <Given text={text} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
