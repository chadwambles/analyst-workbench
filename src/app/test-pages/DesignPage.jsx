import { Link } from 'react-router';
import styles from './DesignPage.module.css';

const COLORS = [
  '--ground',
  '--panel',
  '--panel-quiet',
  '--ink',
  '--ink-2',
  '--ink-3',
  '--ink-inverse',
  '--ink-on-accent',
  '--accent',
  '--accent-strong',
  '--highlight',
  '--highlight-ink',
  '--line',
  '--allow-bg',
  '--allow-ink',
  '--refuse-bg',
  '--refuse-ink',
  '--edge-bg',
  '--edge-ink',
  '--warn-ink',
];

const TYPE = [
  { role: 'Product name', className: styles.productName },
  { role: 'Tool or item title', className: styles.itemTitle },
  { role: 'Sentence builder', className: styles.sentence },
  { role: 'Body and tables', className: styles.body },
  { role: 'Emphasis, buttons', className: styles.emphasis },
  { role: 'Small labels, status', className: styles.small },
  { role: 'Pill text', className: styles.pillText },
];

const RADII = [
  '--radius-panel',
  '--radius-item',
  '--radius-nav',
  '--radius-chip',
  '--radius-pill',
];

const SPACES = [
  '--space-1',
  '--space-2',
  '--space-3',
  '--space-4',
  '--space-5',
];

function tokenValue(name) {
  return getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim();
}

function TokenLabel({ name }) {
  return (
    <p className={styles.label}>
      <span className={styles.name}>{name}</span>
      <span>{tokenValue(name)}</span>
    </p>
  );
}

export default function DesignPage() {
  return (
    <main className={styles.page}>
      <h1>Design tokens</h1>
      <p>
        Every value from DESIGN.md. <Link to="/">Go to the home page</Link>
      </p>

      <section className={styles.section}>
        <h2>Color</h2>
        <ul className={styles.grid}>
          {COLORS.map((name) => (
            <li key={name}>
              <div
                className={styles.swatch}
                style={{ background: `var(${name})` }}
              />
              <TokenLabel name={name} />
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section}>
        <h2>Type</h2>
        <ul className={styles.stack}>
          {TYPE.map(({ role, className }) => (
            <li key={role}>
              <p className={styles.label}>{role}</p>
              <p className={className}>As an analyst, I want to see this</p>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section}>
        <h2>Radius</h2>
        <ul className={styles.grid}>
          {RADII.map((name) => (
            <li key={name}>
              <div
                className={styles.shape}
                style={{ borderRadius: `var(${name})` }}
              />
              <TokenLabel name={name} />
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section}>
        <h2>Space</h2>
        <ul className={styles.stack}>
          {SPACES.map((name) => (
            <li key={name}>
              <div className={styles.bar} style={{ width: `var(${name})` }} />
              <TokenLabel name={name} />
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
