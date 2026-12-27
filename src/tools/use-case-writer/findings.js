// R8 and R11 in specs/use-case-writer.md: what the words say.
import { isFilled } from '../../lib/sheet/work.js';
import { wordFinder } from '../../lib/words.js';

export const screenWords = wordFinder(
  'click,clicks,clicked,clicking,double-click,button,buttons,dropdown,drop-down,checkbox,check box,radio button,menu,menus,icon,icons,tab,tabs,scroll,scrolls,scrolling,hover,hovers,swipe,swipes,popup,pop-up,pops up,dialog,modal,text box,textbox,text field,input field,screen,screens,page,pages,left corner,right corner,top left,top right,top of the,bottom of the,blue,green,red,gray,types in,tap,taps,tapping,press,presses,pressing'.split(
    ',',
  ),
);

// The words under "Found" in the exports.
export const foundWords = ({ text }) => {
  const words = screenWords(text);
  return words && `Screen detail: "${words}"`;
};

export const linesOf = ({ text }) => {
  const found = foundWords({ text });
  return found ? [`${found}. What does this step get done?`] : [];
};

// The numbers of the steps where nothing else can happen yet. None while there is
// nothing to compare with.
export function withoutPath({ steps, paths }) {
  if (paths.length === 0 || steps.length === 1) return [];
  const taken = new Set(
    paths.filter(({ when }) => isFilled(when)).map(({ step }) => step),
  );
  return steps.flatMap(({ id, text }, index) =>
    isFilled(text) && !taken.has(id) ? [index + 1] : [],
  );
}

const inList = (numbers) =>
  numbers.length === 1
    ? `${numbers[0]}`
    : `${numbers.slice(0, -1).join(', ')} and ${numbers.at(-1)}`;

export function withoutPathLine(useCase) {
  const numbers = withoutPath(useCase);
  if (numbers.length === 0) return '';
  return `You haven't said what else can happen at ${numbers.length === 1 ? 'this step' : 'these steps'}: ${inList(numbers)}.`;
}
