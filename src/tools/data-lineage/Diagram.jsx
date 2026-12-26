import Button from '../../components/Button.jsx';
import Drawing from '../../components/Drawing.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { measureText, useFont } from '../../lib/drawing.js';
import { makePicture, pictureName } from '../../lib/picture.js';
import { boxCount, layOut, MOST_BOXES, toShapes } from './diagram.js';

const HEADING = 'The diagram';

function draw(map) {
  const drawing = layOut(map, measureText);
  return { ...drawing, shapes: toShapes(drawing) };
}
const wordsIn = ({ steps }) =>
  steps.map(({ name, from, who }) => `${name} ${from} ${who}`).join(' ');

// R11.
export default function Diagram({ item: map, download, sayFailed }) {
  useFont(); // Draws again once the text can be measured.
  const count = boxCount(map);
  if (count === 0) return null;
  if (count > MOST_BOXES) {
    return (
      <ResultBox heading={HEADING}>
        <p>
          This map has {count} boxes. More than {MOST_BOXES} is hard to read in
          one picture. Split it into smaller maps.
        </p>
      </ResultBox>
    );
  }

  async function handlePicture() {
    const { title } = map;
    const picture = await makePicture({
      title,
      words: wordsIn(map),
      draw: () => draw(map),
    });
    if (!picture) {
      sayFailed('The picture could not be made. Your map is unchanged.');
      return;
    }
    download(pictureName(title, 'data-lineage'), picture, 'image/png');
  }

  const { width, height, shapes } = draw(map);
  return (
    <ResultBox
      heading={HEADING}
      isBare
      actions={
        <Button variant="quiet" onClick={handlePicture}>
          Download picture
        </Button>
      }
    >
      <Drawing
        name="Diagram"
        label={`Diagram of ${map.title}.`}
        width={width}
        height={height}
        shapes={shapes}
      />
    </ResultBox>
  );
}
