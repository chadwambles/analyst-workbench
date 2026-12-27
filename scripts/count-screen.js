// node scripts/count-screen.js <address> [--width=1440] [--height=900] [--json] <path> ...
// Counts what a page shows in one screen height, with nothing hovered. The
// measures are those of the ui-designer agent, so a screen can be compared before
// and after a change. Anything inside [data-not-counted] is left out.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

export const MEASURES = {
  controls: 'Things to press or fill in',
  own: "of those, with the visitor's own words",
  site: "of those, the site's",
  filledButtons: 'Filled buttons',
  shapes: 'Filled or tinted shapes',
  colors: 'Text colors',
  styles: 'Text styles',
  mostRepeated: 'Same action, most often',
  emptyFields: 'Empty fields',
  notNeeded: 'of those, that say they are optional or for another case',
  ownShare: "Screen with the visitor's words, in percent",
  siteShare: "Screen with the site's words, in percent",
};

// Runs in the page. words: every text in the visitor's work, to tell it from the
// site's own.
export function countInPage(words) {
  const LEAST = 4; // Pixels in view before something counts.
  const plain = (text) => text.replace(/\s+/g, ' ').trim().toLowerCase();
  const known = words.map(plain).filter((text) => text.length > 2);
  // A line that is the visitor's, or a longer text with it inside. Short words, such
  // as "Tester", can be in the site's own sentences too.
  const isKnown = (text) => {
    const lines = text.split('\n').map(plain);
    const whole = plain(text);
    return known.some(
      (one) => lines.includes(one) || (one.length > 12 && whole.includes(one)),
    );
  };
  const parentOf = (element) =>
    element.parentElement ?? element.getRootNode().host ?? null;

  // The part of a box that is in view, after every parent has cut it.
  function inView(box, element) {
    let [left, top, right, bottom] = [
      Math.max(0, box.left),
      Math.max(0, box.top),
      Math.min(window.innerWidth, box.right),
      Math.min(window.innerHeight, box.bottom),
    ];
    for (let one = parentOf(element); one; one = parentOf(one)) {
      const { overflowX, overflowY } = getComputedStyle(one);
      const edge = one.getBoundingClientRect();
      if (one === document.documentElement || one === document.body) continue;
      if (overflowX !== 'visible') {
        left = Math.max(left, edge.left);
        right = Math.min(right, edge.right);
      }
      if (overflowY !== 'visible') {
        top = Math.max(top, edge.top);
        bottom = Math.min(bottom, edge.bottom);
      }
    }
    const isSeen = right - left >= LEAST && bottom - top >= LEAST;
    return isSeen ? { left, top, right, bottom } : null;
  }

  const skipped = (element) =>
    element.closest('[data-not-counted], [aria-hidden="true"], head, script');
  const all = [...document.querySelectorAll('body *')].filter(
    (element) =>
      !skipped(element) &&
      element.checkVisibility({
        opacityProperty: true,
        visibilityProperty: true,
      }),
  );
  const boxOf = (element) => inView(element.getBoundingClientRect(), element);

  // Colors, as [red, green, blue, alpha].
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  const seen = new Map();
  function toParts(color) {
    if (!seen.has(color)) {
      pen.clearRect(0, 0, 1, 1);
      pen.fillStyle = color;
      pen.fillRect(0, 0, 1, 1);
      seen.set(color, [...pen.getImageData(0, 0, 1, 1).data]);
    }
    return seen.get(color);
  }
  const fillOf = (element) =>
    toParts(getComputedStyle(element).backgroundColor);
  function behind(element) {
    for (let one = parentOf(element); one; one = parentOf(one)) {
      const fill = fillOf(one);
      if (fill[3] > 0) return fill;
    }
    return [255, 255, 255, 255];
  }
  const light = (parts) => {
    const [r, g, b] = parts.slice(0, 3).map((part) => {
      const share = part / 255;
      return share <= 0.04045
        ? share / 12.92
        : ((share + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const [high, low] = [light(a), light(b)].sort((one, other) => other - one);
    return (high + 0.05) / (low + 0.05);
  };

  const PRESSABLE =
    'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [contenteditable="true"]';
  const FIELD = 'input, select, textarea';
  const controls = all.filter(
    (element) => element.matches(PRESSABLE) && boxOf(element),
  );
  const chosen = (select) => select.selectedOptions[0]?.textContent ?? '';
  const textOf = (element) => {
    if (element.matches('select')) return chosen(element);
    if (element.matches(FIELD)) return element.value;
    return element.innerText;
  };
  const isOwn = (element) =>
    element.matches(FIELD)
      ? element.value.trim() !== ''
      : isKnown(textOf(element));
  const own = controls.filter(isOwn);

  const isFilled = (element) => {
    const fill = fillOf(element);
    const back = behind(element);
    return fill[3] > 0 && fill.slice(0, 3).join() !== back.slice(0, 3).join();
  };
  const shapes = all.filter((element) => isFilled(element) && boxOf(element));
  // A fill that stands out as much as the edge of a field has to.
  const filledButtons = controls.filter(
    (element) =>
      !element.matches(FIELD) &&
      isFilled(element) &&
      contrast(fillOf(element), behind(element)) >= 3,
  );

  // Every piece of text in view: { text, element, style, boxes, isOwn }.
  const texts = all.flatMap((element) => {
    if (element.matches('option, optgroup')) return [];
    const box = boxOf(element);
    if (!box) return [];
    if (element.matches(FIELD)) {
      if (element.matches('[type="checkbox"], [type="radio"]')) return [];
      const isEmpty = !element.value.trim() && !element.matches('select');
      const text = isEmpty ? element.placeholder : textOf(element);
      const style = getComputedStyle(element, isEmpty ? '::placeholder' : null);
      return text ? [{ text, style, boxes: [box], isOwn: isOwn(element) }] : [];
    }
    return [...element.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE && node.data.trim())
      .flatMap((node) => {
        const range = document.createRange();
        range.selectNodeContents(node);
        const boxes = [...range.getClientRects()]
          .map((one) => inView(one, element))
          .filter(Boolean);
        // What the visitor wrote can be on the page in parts.
        const isMine = isKnown(node.data) || isKnownPart(node.data);
        return boxes.length === 0
          ? []
          : [
              {
                text: node.data,
                style: getComputedStyle(element),
                boxes,
                isOwn: isMine,
              },
            ];
      });
  });
  function isKnownPart(text) {
    const part = plain(text);
    return part.length > 12 && known.some((one) => one.includes(part));
  }

  const GRID = 8;
  function share(some) {
    const cells = new Set();
    for (const { boxes } of some)
      for (const { left, top, right, bottom } of boxes)
        for (let x = Math.floor(left / GRID); x * GRID < right; x += 1)
          for (let y = Math.floor(top / GRID); y * GRID < bottom; y += 1)
            cells.add(`${x},${y}`);
    const whole = (window.innerWidth * window.innerHeight) / GRID ** 2;
    return Math.round((cells.size / whole) * 1000) / 10;
  }

  const actions = new Map();
  for (const element of controls) {
    if (element.matches(FIELD) || own.includes(element)) continue;
    const name =
      plain(element.innerText) ||
      plain(element.ariaLabel ?? '').replace(/\d+/g, '');
    actions.set(name, (actions.get(name) ?? 0) + 1);
  }
  const [action = '', times = 0] =
    [...actions].sort(([, a], [, b]) => b - a)[0] ?? [];

  const empty = controls.filter(
    (element) =>
      element.matches(FIELD) &&
      !element.matches('[type="checkbox"], [type="radio"], [type="file"]') &&
      element.value.trim() === '',
  );
  return {
    controls: controls.length,
    own: own.length,
    site: controls.length - own.length,
    filledButtons: filledButtons.length,
    shapes: shapes.length,
    colors: new Set(texts.map(({ style }) => toParts(style.color).join())).size,
    styles: new Set(
      texts.map(({ style }) => `${style.fontSize} ${style.fontWeight}`),
    ).size,
    mostRepeated: times > 1 ? `${action}: ${times}` : 'none',
    emptyFields: empty.length,
    notNeeded: empty.filter((element) =>
      /^(only (if|when|for)|optional)/i.test(element.placeholder ?? ''),
    ).length,
    ownShare: share(texts.filter((one) => one.isOwn)),
    siteShare: share(texts.filter((one) => !one.isOwn)),
  };
}

// Every text in a tool's work, such as its sample.json.
export function wordsIn(value) {
  if (typeof value === 'string') return [value];
  if (value === null || typeof value !== 'object') return [];
  return Object.entries(value).flatMap(([name, one]) =>
    ['id', 'updatedAt', 'selectedId'].includes(name) ? [] : wordsIn(one),
  );
}

export async function countScreen(page, words) {
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(countInPage, words);
}

async function main(args) {
  const option = (name, normal) =>
    args.find((one) => one.startsWith(`--${name}=`))?.split('=')[1] ?? normal;
  const [address, ...paths] = args.filter((one) => !one.startsWith('--'));
  // The samples of the tool that the page is about. The home page has none.
  const tools = readdirSync('src/tools').filter((tool) =>
    existsSync(`src/tools/${tool}/sample.json`),
  );
  const wordsFor = (path) =>
    tools
      .filter((tool) => path.split(/[/?]/).includes(tool))
      .flatMap((tool) =>
        wordsIn(
          JSON.parse(readFileSync(`src/tools/${tool}/sample.json`, 'utf8')),
        ),
      );
  const browser = await chromium.launch();
  async function countPath(path) {
    const context = await browser.newContext({
      viewport: {
        width: Number(option('width', 1440)),
        height: Number(option('height', 900)),
      },
    });
    const page = await context.newPage();
    // Without the first slash, Git Bash leaves the path alone.
    await page.goto(new URL(path, address).href);
    await page.locator('main :is(h1, h2, h3, button, a)').first().waitFor();
    await page.waitForTimeout(300);
    const counted = await countScreen(page, wordsFor(path));
    await context.close();
    return [path, counted];
  }
  const counts = Object.fromEntries(await Promise.all(paths.map(countPath)));
  await browser.close();
  if (args.includes('--json'))
    return console.log(JSON.stringify(counts, null, 2));
  console.log(`| Measure | ${paths.join(' | ')} |`);
  console.log(`|---|${paths.map(() => '---|').join('')}`);
  for (const [id, name] of Object.entries(MEASURES))
    console.log(
      `| ${name} | ${paths.map((path) => counts[path][id]).join(' | ')} |`,
    );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
  await main(process.argv.slice(2));
