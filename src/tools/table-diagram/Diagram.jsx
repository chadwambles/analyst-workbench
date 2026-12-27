import Button from '../../components/Button.jsx';
import Drawing from '../../components/Drawing.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { measureText, useFont } from '../../lib/drawing.js';
import { makePicture, pictureName } from '../../lib/picture.js';
import { boxCount, layOut, MOST_BOXES, toShapes } from './diagram.js';

function draw(diagram) {
  const drawing = layOut(diagram, measureText);
  return { ...drawing, shapes: toShapes(drawing) };
}
const wordsIn = ({ columns }) =>
  columns.map(({ table, name, to }) => `${table} ${name} ${to}`).join(' ');

// R9.
export default function Diagram({ item: diagram, download, sayFailed }) {
  useFont(); // Draws again once the text can be measured.
  const count = boxCount(diagram);
  if (count === 0) return null;
  if (count > MOST_BOXES) {
    return (
      <ResultBox heading="Diagram">
        <p>
          More than {MOST_BOXES} tables are hard to read in one picture. Split
          them into two diagrams.
        </p>
      </ResultBox>
    );
  }

  async function handlePicture() {
    const { title } = diagram;
    const picture = await makePicture({
      title,
      words: wordsIn(diagram),
      draw: () => draw(diagram),
    });
    if (!picture) {
      sayFailed('The picture could not be made. Your diagram is unchanged.');
      return;
    }
    download(pictureName(title, 'table-diagram'), picture, 'image/png');
  }

  const { width, height, shapes, lines } = draw(diagram);
  const hasLinks = lines.length > 0;
  return (
    <ResultBox
      heading="Diagram"
      isBare
      actions={
        <Button variant="quiet" onClick={handlePicture}>
          Download picture
        </Button>
      }
    >
      <Drawing
        name="Diagram"
        label={`Diagram of ${diagram.title}.${hasLinks ? ' The links in words are under it.' : ''}`}
        width={width}
        height={height}
        shapes={shapes}
      />
    </ResultBox>
  );
}
