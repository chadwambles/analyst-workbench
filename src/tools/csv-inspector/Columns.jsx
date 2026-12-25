import ResultBox from '../../components/ResultBox.jsx';
import ResultTable from '../../components/ResultTable.jsx';
import { kindWords } from './logic.js';

const NAME = 'What is in it';
const COLUMNS = ['Column', 'Kind', 'Empty', 'Different', 'Lowest', 'Highest'];

const rowsWords = (size) => {
  const number = Number(size);
  if (size.trim() === '' || Number.isNaN(number)) return '';
  return `${number.toLocaleString('en-US')} ${number === 1 ? 'row' : 'rows'}`;
};

// R8. Each column of the file. What is saved of it, and not the file.
export default function Columns({ item: { file, size, columns } }) {
  if (columns.length === 0) return null;
  const about = [file.trim(), rowsWords(size)].filter(Boolean).join(', ');
  return (
    <ResultBox
      heading={NAME}
      hint={about}
      note="Only this table and the questions are saved, not the file."
    >
      <ResultTable
        name={NAME}
        columns={COLUMNS}
        rows={columns.map(
          ({ id, name, kind, empty, different, lowest, highest }) => ({
            id,
            cells: [name, kindWords(kind), empty, different, lowest, highest],
            warnAt: null,
          }),
        )}
      />
    </ResultBox>
  );
}
