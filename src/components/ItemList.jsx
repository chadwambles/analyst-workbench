import Button from './Button.jsx';
import styles from './ItemList.module.css';
import Panel from './Panel.jsx';

// items: [{ id, title, status, ready }]. footer: optional, for buttons that
// are about all the items.
export default function ItemList({
  heading,
  items,
  selectedId,
  onSelect,
  newLabel,
  onNew,
  footer,
}) {
  return (
    <Panel compact footer={footer}>
      <div className={styles.top}>
        <h2 className={styles.heading}>
          {heading} <span className={styles.count}>{items.length}</span>
        </h2>
        <Button onClick={onNew}>{newLabel}</Button>
      </div>
      <ul className={styles.list} aria-label={heading}>
        {items.map(({ id, title, status, ready }) => {
          const selected = id === selectedId;
          return (
            <li key={id}>
              <button
                type="button"
                className={`${styles.item} ${selected ? styles.selected : ''}`}
                aria-current={selected ? 'true' : undefined}
                onClick={() => onSelect(id)}
              >
                <span className={styles.title}>{title}</span>
                <span
                  className={`${styles.status} ${ready ? styles.ready : ''}`}
                >
                  {status}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
