import Button from '../../components/Button.jsx';
import Drawing from '../../components/Drawing.jsx';
import ResultBox from '../../components/ResultBox.jsx';
import { measureText, useFont } from '../../lib/drawing.js';
import { makePicture, pictureName } from '../../lib/picture.js';
import { isFilled } from '../../lib/sheet/work.js';
import { layOut, toShapes } from './diagram.js';
import { treeOf } from './tree.js';

const draw = (tree) => {
  const drawing = layOut(tree, measureText);
  return { ...drawing, shapes: toShapes(drawing) };
};

// R12.
export default function Diagram({ item: tree, download, sayFailed }) {
  useFont(); // Draws again once the text can be measured.
  if (!tree.parts.some(({ name }) => isFilled(name))) return null;
  const { tops, left } = treeOf(tree);

  async function handlePicture() {
    const { title, parts } = tree;
    const picture = await makePicture({
      title,
      words: parts.map(({ name, value }) => `${name} ${value}`).join(' '),
      draw: () => draw(tree),
    });
    if (!picture) {
      sayFailed('The picture could not be made. Your tree is unchanged.');
      return;
    }
    download(pictureName(title, 'metric-tree'), picture, 'image/png');
  }

  const isDrawn = tops.length > 0;
  const { width, height, shapes } = draw(tree);
  return (
    <ResultBox
      heading="Diagram"
      isBare
      actions={
        isDrawn && (
          <Button variant="quiet" onClick={handlePicture}>
            Download picture
          </Button>
        )
      }
      note={
        left.length > 0 &&
        `Left out of the diagram until you break the circle: ${left.join(', ')}.`
      }
    >
      {isDrawn && (
        <Drawing
          name="Diagram"
          label={`Diagram of ${tree.title}. The table above says the same in words.`}
          width={width}
          height={height}
          shapes={shapes}
        />
      )}
    </ResultBox>
  );
}
