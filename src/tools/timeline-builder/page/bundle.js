// R16 in specs/timeline-builder.md: one HTML file that opens without the internet. It
// gets the site's own drawing files as text, without their imports, and the timeline as
// data that is never part of the code.
import tokens from '../../../styles/tokens.css?raw';
import dates from '../dates.js?raw';
import across from '../draw/across.js?raw';
import axis from '../draw/axis.js?raw';
import down from '../draw/down.js?raw';
import layCode from '../draw/lay.js?raw';
import notes from '../draw/notes.js?raw';
import paper from '../draw/paper.js?raw';
import story from '../draw/story.js?raw';
import text from '../draw/text.js?raw';
import view from '../draw/view.js?raw';
import paperStyle from '../Paper.module.css?raw';
import themeStyle from '../Theme.module.css?raw';
import open from './open.js?raw';
import pageStyle from './page.css?raw';

// Each comes after what it uses.
const FILES = {
  ...{ dates, text, axis, across, down, story, notes },
  ...{ lay: layCode, paper, view, open },
};

// A file as a function that gives what it exports. Only for our own files, which import
// by name.
export function asPart(name, code) {
  const names = new Set();
  const body = code
    .replace(
      /^import\s*\{([^}]*)\}\s*from\s*'[^']*?([\w-]+)\.js';$/gm,
      (_, what, from) =>
        `const {${what.replace(/\bas\b/g, ':')}} = parts.${from};`,
    )
    .replace(/^export (const|let|function\*?) (\w+)/gm, (_, kind, own) => {
      names.add(own);
      return `${kind} ${own}`;
    })
    .replace(/^export \{([^}]*)\};$/gm, (_, what) => {
      for (const own of what.split(',')) if (own.trim()) names.add(own.trim());
      return '';
    })
    // The comments are for whoever works on the site.
    .replace(/^\s*\/\/.*\n/gm, '');
  return `parts.${name} = (() => {\n${body}\nreturn { ${[...names].join(', ')} };\n})();\n`;
}
export const script = () =>
  `'use strict';\n(() => {\nconst parts = {};\n${Object.entries(FILES)
    .map(([name, code]) => asPart(name, code))
    .join('')}})();\n`;

const withoutNotes = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
export const style = () =>
  [
    withoutNotes(tokens).replace(/Figtree, /, ''),
    withoutNotes(paperStyle),
    withoutNotes(themeStyle),
    withoutNotes(pageStyle),
  ].join('\n');

const asText = (words) =>
  words
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
// JSON in which nothing can end the part of the page that it is in.
export const asData = (value) =>
  JSON.stringify(value).replace(
    /[<>&'\u2028\u2029]/g,
    (sign) => `\\u${sign.charCodeAt(0).toString(16).padStart(4, '0')}`,
  );

// Only what is on the timeline, with ids that say nothing.
export function contentsOf(scene) {
  const short = (all, letter) =>
    new Map(all.map(({ id }, index) => [id, `${letter}${index + 1}`]));
  const events = short(scene.events, 'e');
  const lanes = short(scene.lanes, 'l');
  const eras = short(scene.eras, 'r');
  return {
    title: scene.title,
    isToday: scene.isToday,
    events: scene.events.map((event) => ({
      ...event,
      id: events.get(event.id),
      lane: lanes.get(event.lane) ?? '',
      era: eras.get(event.era) ?? '',
    })),
    lanes: scene.lanes.map((lane) => ({ ...lane, id: lanes.get(lane.id) })),
    eras: scene.eras.map((era) => ({ ...era, id: eras.get(era.id) })),
  };
}

// The timeline as a list, for paper and for a program that runs no scripts.
function listOf({ events, lanes, eras }) {
  const items = [];
  const waiting = [...eras];
  for (const event of events) {
    const reach = event.isVague ? event.to : event.from;
    while (waiting.length > 0 && waiting[0].from <= reach) {
      items.push({ era: waiting.shift() });
    }
    items.push({ event });
  }
  for (const era of waiting) items.push({ era });
  const colorOf = (color) => (color ? ` data-color="${asText(color)}"` : '');
  // A date isn't cut in two.
  const datesOf = (when) =>
    asText(when).replace(/ to (.*)$/, ' to <span class="list-date">$1</span>');
  const rows = items.map(({ era, event }) => {
    if (era) {
      return `<li class="list-era"${colorOf(era.color)}><b dir="auto">${asText(era.name)}</b> ${datesOf(era.when)}</li>`;
    }
    const lane = lanes.find(({ id }) => id === event.lane)?.name;
    return [
      `<li${colorOf(event.color)}><span class="list-when">${datesOf(event.when)}</span><div>`,
      `<b dir="auto">${asText(event.name || 'No title')}</b>`,
      lane && `<p class="list-lane" dir="auto">${asText(lane)}</p>`,
      event.detail && `<p dir="auto">${asText(event.detail)}</p>`,
      '</div></li>',
    ]
      .filter(Boolean)
      .join('');
  });
  return rows.join('\n');
}

async function printOf(code) {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(code),
  );
  return `'sha256-${btoa(String.fromCharCode(...new Uint8Array(bytes)))}'`;
}

const SIGNS = { out: 'M3 8h10', in: 'M3 8h10M8 3v10' };
const sign = (name) =>
  `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="${SIGNS[name]}"/></svg>`;

// theme and layout: as the timeline has them. layouts: { [name]: words }.
export async function webPage(scene, { theme, layout, layouts }) {
  const data = contentsOf(scene);
  const [code, css] = [script(), style()];
  const policy = `default-src 'none'; script-src ${await printOf(code)}; style-src ${await printOf(css)}; base-uri 'none'; form-action 'none'`;
  const legend = data.lanes
    .filter(({ color }) => color)
    .map(
      ({ name, color }) =>
        `<li data-color="${asText(color)}"><span dir="auto">${asText(name)}</span></li>`,
    )
    .join('');
  const options = Object.entries(layouts)
    .map(([name, words]) => `<option value="${name}">${words}</option>`)
    .join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<title>${asText(data.title)}</title>
<style>${css}</style>
</head>
<body>
<h1 dir="auto">${asText(data.title)}</h1>
<main class="screen">
<div class="controls">
<button type="button" id="go" hidden>Go to today</button>
<span id="zoom" hidden>
<button type="button" id="out" aria-label="Zoom out">${sign('out')}</button>
<button type="button" id="in" aria-label="Zoom in">${sign('in')}</button>
<button type="button" id="fit" aria-label="Fit to screen">Fit</button>
</span>
<label>Layout <select id="layout">${options}</select></label>
<button type="button" id="today" aria-pressed="false">Show today</button>
</div>
<div class="paper" data-theme="${asText(theme)}">
<div id="box" role="group" aria-label="The drawing" tabindex="0"></div>
${legend && `<ul class="legend" aria-label="Colors of the lanes">${legend}</ul>`}
<div id="details" role="dialog" tabindex="-1" hidden></div>
</div>
<div id="notes"></div>
</main>
<ol class="list paper" data-theme="${theme === 'night' ? 'sage' : asText(theme)}">
${listOf(data)}
</ol>
<script type="application/json" id="data">${asData({ scene: data, layout })}</script>
<script>${code}</script>
</body>
</html>
`;
}
