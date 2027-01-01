import styles from './SafeToPaste.module.css';

// Whether the words of the list are saved. Off in a new list.
export default function Keep({ item, change }) {
  const isOn = item.keep === 'yes';
  return (
    <div className={styles.keep}>
      <label className={styles.check}>
        <input
          type="checkbox"
          data-field-id={`${item.id}-keep`}
          checked={isOn}
          onChange={({ target }) =>
            change((own) => ({ ...own, keep: target.checked ? 'yes' : '' }))
          }
        />
        <span>Keep these words on this device</span>
      </label>
      <p className={styles.small}>
        {isOn
          ? 'The words are saved in this browser, and are in every export.'
          : 'These words are gone after a refresh. The title stays.'}
      </p>
    </div>
  );
}
