import Button from '../../components/Button.jsx';
import { copyFound } from '../../components/copyFound.jsx';
import Folded from '../../components/Folded.jsx';
import { ChoiceField } from '../../components/FormField.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import Sign from '../../components/Sign.jsx';
import { isFilled } from '../../lib/sheet/work.js';
import { foundCopy, nothingFound } from './foundText.js';
import { KINDS, MOST_OF_A_KIND } from './find.js';
import { countsOf, groupsOf, isAnswered, leftOutOf } from './groups.js';
import {
  isToFix,
  listForOwner,
  noteOf,
  plural,
  sayWhole,
  titleOf,
} from './say.js';
import styles from './WorkbookChecker.module.css';

// With fewer, two filters are only two more things to press.
const FILTERS_FROM = 11;
const KIND_COUNT = Object.keys(KINDS).length;
const NOTE =
  "These are written rules, not AI. They can't know what the numbers should be.";

function endOf({ answer, why, gone }) {
  if (answer === '') return gone === 'new' ? 'New' : '';
  const words =
    answer === 'fix' ? 'To fix' : why.trim() ? 'Fine' : 'Fine, say why';
  return gone === 'lost' ? `${words}, not found again` : words;
}

function Line({ finding, isOpen, isWide, open }) {
  const note = noteOf(finding);
  const end = endOf(finding);
  return (
    <button
      type="button"
      className={`${styles.line} ${finding.answer ? styles.answered : ''} ${isOpen ? styles.isOpen : ''}`}
      data-own
      data-line={finding.id}
      aria-current={isWide && isOpen ? 'true' : undefined}
      aria-expanded={isWide ? undefined : isOpen}
      onClick={open}
    >
      <Sign name="arrow" isOpen={isOpen} />
      <span className={styles.name}>
        {titleOf(finding)}
        {note && ' '}
        {note && <span className={styles.note}>{note}</span>}
      </span>
      {/* The spaces are for a screen reader, which reads it as one name. */}{' '}
      {end && (
        <span
          className={`${styles.end} ${finding.answer === 'fix' ? styles.toFix : ''}`}
        >
          {end}
        </span>
      )}
    </button>
  );
}

function Filters({ all, filter, setFilter }) {
  const { kind, sheet } = filter;
  const kinds = Object.keys(KINDS).filter((id) =>
    all.some((one) => one.kind === id),
  );
  const sheets = [...new Set(all.map((one) => one.sheet).filter(Boolean))];
  const count = (own) =>
    all.filter((one) =>
      Object.entries({ ...filter, ...own }).every(
        ([part, value]) => value === '' || one[part] === value,
      ),
    ).length;
  return (
    <div className={`${styles.two} ${styles.filters}`} data-filters data-fields>
      <ChoiceField
        label="Kind"
        empty={
          kinds.length === 1 ? 'The only kind' : `All ${kinds.length} kinds`
        }
        canEmpty
        choices={Object.fromEntries(
          kinds.map((id) => [id, `${KINDS[id].name}, ${count({ kind: id })}`]),
        )}
        value={kind}
        onChange={(value) => setFilter({ ...filter, kind: value })}
      />
      <ChoiceField
        label="Sheet"
        empty={
          sheets.length === 1 ? 'The only sheet' : `All ${sheets.length} sheets`
        }
        canEmpty
        choices={Object.fromEntries(
          sheets.map((name) => [name, `${name}, ${count({ sheet: name })}`]),
        )}
        value={sheet}
        onChange={(value) => setFilter({ ...filter, sheet: value })}
      />
    </div>
  );
}

// R10 to R12, and the design in DESIGN.md. children: the open finding.
export default function Findings(props) {
  const { item, all, filter, setFilter, openId, isWide, openLine } = props;
  const { copy, showAll, children } = props;
  const gone = item.findings.filter((one) => one.gone === 'gone');
  const isChecked = isFilled(item.file) || item.findings.length > 0;
  const list = listForOwner(item);
  const hasFilters = all.length >= FILTERS_FROM;
  const groups = groupsOf(all, filter);
  const more = leftOutOf(item);
  const rows = groups.reduce(
    (sum, { kind, isNew, findings }) =>
      sum + 1 + findings.length + (more[kind] && !isNew ? 1 : 0),
    hasFilters ? 1 : 0,
  );
  const versions = countsOf(item);
  // Work from a file doesn't say what was looked at.
  const isWhole = item.sheets !== '' && item.partly !== 'yes';
  const clean = Object.keys(KINDS).filter(
    (kind) => !all.some((one) => one.kind === kind),
  );

  const own = copyFound({ id: item.id, found: foundCopy(item), copy });

  return (
    <ResultBox
      heading="What was found"
      place="found"
      note={isChecked ? NOTE : undefined}
      summary={own.summary}
      // Always the same lines, or the list moves up under the pointer at the first answer.
      hint={
        own.hint && (
          <span className={styles.lines}>
            {own.hint}
            {all.length > 0 && (
              <span>
                {list === ''
                  ? "You haven't marked anything to fix yet."
                  : `${plural(item.findings.filter(isToFix).length, 'thing')} to fix. The list has their sheets, cells and formulas.`}
              </span>
            )}
          </span>
        )
      }
      actions={
        own.actions && (
          <>
            {own.actions}
            {all.length > 0 && (
              <Button
                variant="quiet"
                disabled={list === ''}
                onClick={() => copy(list, 'list')}
              >
                Copy the list for the owner
              </Button>
            )}
          </>
        )
      }
    >
      {versions && <p>{versions}</p>}
      {!isChecked && (
        <p className={styles.quiet}>
          Open a workbook, and read here what could be wrong in it.
        </p>
      )}
      {isChecked && all.length === 0 && (
        <>
          <p className={styles.words}>{nothingFound(item)}</p>
          <Folded heading="The 12 things it looks for">
            <ul className={styles.gone}>
              {Object.entries(KINDS).map(([kind, { name }]) => (
                <li key={kind}>{name}</li>
              ))}
            </ul>
          </Folded>
        </>
      )}
      {all.length > 0 && (
        <div className={styles.list} style={{ '--rows': rows }}>
          {hasFilters && (
            <Filters all={all} filter={filter} setFilter={setFilter} />
          )}
          {groups.map(({ id, kind, isNew, findings }) => {
            const isDone = findings.every(isAnswered);
            const { length } = findings;
            return (
              <section key={id} aria-label={KINDS[kind].name}>
                <h3 className={`${styles.kind} ${isDone ? styles.isDone : ''}`}>
                  {KINDS[kind].name}
                  <span>
                    {isNew
                      ? `${length} new`
                      : isDone && length > 1
                        ? `${length}, all answered`
                        : length}
                  </span>
                </h3>
                <ul role="list">
                  {findings.map((finding) => (
                    <li key={finding.id}>
                      <Line
                        finding={finding}
                        isOpen={finding.id === openId}
                        isWide={isWide}
                        open={() => openLine(finding.id)}
                      />
                      {finding.id === openId && children}
                    </li>
                  ))}
                  {more[kind] && !isNew && (
                    <li className={styles.more}>
                      And {more[kind].toLocaleString('en-US')} more. At most{' '}
                      {MOST_OF_A_KIND} of a kind are kept.
                    </li>
                  )}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      {all.length > 0 && groups.length === 0 && (
        <p className={styles.quiet}>
          Nothing of this kind{filter.sheet && ` on ${filter.sheet}`}.{' '}
          <Button variant="small" onClick={showAll}>
            Show all {all.length}
          </Button>
        </p>
      )}
      {isWhole && all.length > 0 && clean.length > 0 && (
        <Folded
          heading={`${KIND_COUNT} things checked, ${clean.length} not found`}
        >
          <ul className={styles.gone}>
            {clean.map((kind) => (
              <li key={kind}>{KINDS[kind].name}</li>
            ))}
          </ul>
        </Folded>
      )}
      {gone.length > 0 && (
        <Folded
          heading="Gone in this version"
          summary={
            gone.length === 1
              ? '1, and it counts as fixed'
              : `${gone.length}, and they count as fixed`
          }
        >
          <ul className={styles.gone}>
            {gone.map((finding) => (
              <li key={finding.id}>{sayWhole(finding)}</li>
            ))}
          </ul>
        </Folded>
      )}
    </ResultBox>
  );
}
