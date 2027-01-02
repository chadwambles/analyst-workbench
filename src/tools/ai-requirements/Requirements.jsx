import Menu from '../../components/Menu.jsx';
import TextResult from '../../components/TextResult.jsx';
import {
  checkerCsv,
  matrixCsv,
  openQuestionsOf,
  requirementsOf,
  requirementsText,
} from './requirements.js';

// R10.
export default function Requirements({ item, copy, download }) {
  const all = requirementsOf(item);
  const open = openQuestionsOf(item);
  if (all.length + open.length === 0) return null;
  return (
    <TextResult
      heading="The requirements"
      result={{
        title: item.title,
        parts: [
          ...all.map(({ number, text }) => ({ heading: number, text })),
          { heading: 'Open questions', items: open },
        ],
      }}
      what="requirements"
      action="Copy the requirements"
      text={requirementsText(item)}
      copy={copy}
      note={
        all.length > 0 &&
        'The numbers follow the order, so they can change. Copy the list when the numbers can stay.'
      }
    >
      {all.length > 0 && (
        <Menu
          label="Download"
          choices={[
            {
              words: 'Download for the requirement checker',
              hint: 'To look for vague words',
              onPick: () =>
                download(
                  'requirements-to-check.csv',
                  checkerCsv(item),
                  'text/csv',
                ),
            },
            {
              words: 'Download for the traceability matrix',
              hint: 'To see which ones have a test',
              onPick: () =>
                download(
                  'requirements-to-trace.csv',
                  matrixCsv(item),
                  'text/csv',
                ),
            },
          ]}
        />
      )}
    </TextResult>
  );
}
