import { Link } from 'react-router';
import styles from './DesignPage.module.css';

const COLORS = [
  '--panel',
  '--ground',
  '--pick',
  '--line',
  '--field-line',
  '--ink',
  '--ink-3',
  '--ink-on-accent',
  '--accent',
  '--accent-strong',
  '--warn-ink',
];

const TYPE = [
  { role: 'Title', className: styles.title, size: '--text-title' },
  { role: 'Heading', className: styles.heading, size: '--text-heading' },
  { role: 'Strong', className: styles.strong },
  { role: 'Body', className: styles.body, size: '--text-body' },
  { role: 'Small', className: styles.small, size: '--text-small' },
];

const RADII = ['--radius-item', '--radius-panel'];

const SPACES = [
  '--space-1',
  '--space-2',
  '--space-3',
  '--space-4',
  '--space-5',
  '--space-6',
];

const SIZES = ['--press', '--sidebar', '--page', '--number', '--read'];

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
          {TYPE.map(({ role, className, size }) => (
            <li key={role}>
              <p className={styles.label}>{role}</p>
              <p className={className}>As an analyst, I want to see this</p>
              {size && (
                <>
                  <TokenLabel name={size} />
                  <TokenLabel name={`${size}-line`} />
                </>
              )}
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

      <section className={styles.section}>
        <h2>Sizes</h2>
        <ul className={styles.stack}>
          {SIZES.map((name) => (
            <li key={name}>
              <TokenLabel name={name} />
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
