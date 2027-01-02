import { Fragment } from 'react';
import ResultTable from '../../components/ResultTable.jsx';
import styles from './AiTestSet.module.css';
import { dayInWords } from './days.js';
import {
  changeOf,
  COUNTS_QUESTIONS,
  KIND_COLUMNS,
  kindRows,
  kindsName,
  openingLine,
  luckyLine,
  totalsOf,
} from './says.js';

// "Got worse: 4, 9." Each number goes to its question.
function Which({ words, numbers, item, goTo }) {
  if (numbers.length === 0) return null;
  return (
    <p>
      {words}:{' '}
      {numbers.map((number, index) => (
        <Fragment key={number}>
          {index > 0 && ' '}
          <span className={styles.which}>
            <button
              type="button"
              className={styles.number}
              aria-label={`Go to question ${number}`}
              onClick={() =>
                goTo({ row: item.questions[number - 1].id, part: 'ask' })
              }
            >
              {number}
            </button>
            {index < numbers.length - 1 ? ',' : '.'}
          </span>
        </Fragment>
      ))}
    </p>
  );
}

// R11: the numbers of one version.
export default function Numbers({ item, version, goTo }) {
  const totals = totalsOf(item, version);
  const opening = openingLine(item, version, dayInWords);
  if (totals.length === 0)
    return opening && <p className={styles.read}>{opening}</p>;
  const change = changeOf(item, version);
  const kinds = kindRows(item, version);
  return (
    <div className={styles.numbers}>
      {opening && <p className={styles.read}>{opening}</p>}
      {totals.map((words) => (
        <p key={words} className={styles.read}>
          {words}
        </p>
      ))}
      {kinds.length > 0 && kindsName(item, version) !== 'By kind' && (
        <p className={styles.hint}>{kindsName(item, version)}</p>
      )}
      {kinds.length > 0 && (
        <ResultTable
          name={kindsName(item, version)}
          columns={KIND_COLUMNS}
          rows={kinds}
          isTight
          keepsWhole
        />
      )}
      {change && (
        <div className={styles.change}>
          <h3 className={styles.title}>Compared with {change.name}</h3>
          {change.parts.map(({ which, lines, worse, better, skipped }) => (
            <div key={which} className={styles.change}>
              {lines.map((words) => (
                <p key={words}>{words}</p>
              ))}
              <Which
                words="Got worse"
                numbers={worse}
                item={item}
                goTo={goTo}
              />
              <Which
                words="Got better"
                numbers={better}
                item={item}
                goTo={goTo}
              />
              {skipped.map((words) => (
                <p key={words}>{words}</p>
              ))}
            </div>
          ))}
        </div>
      )}
      <p className={styles.hint}>{COUNTS_QUESTIONS}</p>
      {item.versions.length > 2 && (
        <p className={styles.hint}>{luckyLine(item)}</p>
      )}
    </div>
  );
}
