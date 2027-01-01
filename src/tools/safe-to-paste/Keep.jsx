import styles from './SafeToPaste.module.css';

// What is true when saving didn't work, or another tab has other lists.
const wordsFor = (isOn, isSaved) => {
  if (isOn)
    return isSaved
      ? 'The words are saved in this browser, and are in every export.'
      : "These words aren't saved yet. Read the message about saving.";
  return isSaved
    ? 'These words are gone after a refresh. The title stays.'
    : 'These words are gone after a refresh. If they were kept before, they are still saved in this browser. Read the message about saving.';
};

// Whether the words of the list are saved. Off in a new list.
export default function Keep({ item, change, isSaved }) {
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
      <p className={styles.small}>{wordsFor(isOn, isSaved)}</p>
    </div>
  );
}
