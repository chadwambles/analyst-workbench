import Button from '../../components/Button.jsx';
import Drawing from '../../components/Drawing.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { measureText, useFont } from '../../lib/drawing.js';
import { makePicture, pictureName } from '../../lib/picture.js';
import { isFilled } from '../../lib/sheet/work.js';
import { layOut, toShapes } from './diagram.js';

const draw = (map) => {
  const drawing = layOut(map, measureText);
  return { ...drawing, shapes: toShapes(drawing) };
};

// R11.
export default function Diagram({ item: map, download, sayFailed }) {
  useFont(); // Draws again once the text can be measured.
  if (!map.statuses.some(({ name }) => isFilled(name))) return null;

  async function handlePicture() {
    const { title, statuses } = map;
    const picture = await makePicture({
      title,
      words: statuses.map(({ name }) => name).join(' '),
      draw: () => draw(map),
    });
    if (!picture) {
      sayFailed('The picture could not be made. Your map is unchanged.');
      return;
    }
    download(pictureName(title, 'status-map'), picture, 'image/png');
  }

  const { width, height, shapes } = draw(map);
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
        label={`Diagram of ${map.title}. The tables above say the same in words.`}
        width={width}
        height={height}
        shapes={shapes}
      />
    </ResultBox>
  );
}
