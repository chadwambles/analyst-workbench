import { Link } from 'react-router';
import { itemPath } from '../lib/openItem.js';
import styles from './WorkList.module.css';

// Items of the visitor from any tool, each a link that opens it. items: [{ toolId,
// toolName, id, title, when }]. Without toolName they are under the heading of their
// tool. label or labelledBy: the name of the list.
export default function WorkList({ items, label, labelledBy }) {
  return (
    <ul className={styles.list} aria-label={label} aria-labelledby={labelledBy}>
      {items.map(({ toolId, toolName, id, title, when }) => (
        <li key={`${toolId} ${id}`}>
          <Link
            to={itemPath(toolId, id)}
            // On a phone, the item and not the list of the tool.
            state={{ editor: 'replaced' }}
            className={`${styles.item} ${toolName ? styles.withTool : ''}`}
            data-own
            onClick={() => window.scrollTo(0, 0)}
          >
            <span className={styles.title}>{title}</span>{' '}
            <span className={styles.about}>
              {toolName && <span>{toolName}</span>} <span>{when}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
