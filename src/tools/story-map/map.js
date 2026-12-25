// What a story map shows, and what is missing in its first release. Rules R9 to
// R11 in specs/story-map.md.
import { toMarkdownText } from '../../lib/export.js';
import { isFilled } from '../../lib/sheet/work.js';

const NO_NAME = 'No name yet';
const wordsOf = ({ text }) => text.trim() || NO_NAME;

// The activities without a story in the first release, with or without a reason.
// Empty while there is no release.
export function stuckAt({ activities, steps, releases, stories }) {
  const [first] = releases;
  if (!first) return [];
  const stepIds = new Set(
    stories
      .filter(({ release }) => release === first.id)
      .map(({ step }) => step),
  );
  const reached = new Set(
    steps.filter(({ id }) => stepIds.has(id)).map(({ activity }) => activity),
  );
  return activities.filter(({ id }) => !reached.has(id));
}

// The reason of an activity counts for its steps too.
function stepNote({ keep }, stories, activity) {
  if (stories.length > 0) return '';
  return isFilled(keep)
    ? `Left out: ${keep.trim()}`
    : isFilled(activity.keep)
      ? ''
      : 'No story yet';
}

// With every step left out, the steps say why.
function activityNote(activity, stuck, steps) {
  const own = steps.filter((step) => step.activity === activity.id);
  const isLeftOut = own.length > 0 && own.every((step) => isFilled(step.keep));
  if (!stuck.includes(activity)) return '';
  return isFilled(activity.keep)
    ? `Left out of the first release: ${activity.keep.trim()}`
    : isLeftOut
      ? ''
      : 'Nothing in the first release';
}

// "stories 2, 6", "story 3", or '' for none.
const numbered = (one, many, numbers) =>
  numbers.length > 0 &&
  `${numbers.length === 1 ? one : many} ${numbers.join(', ')}`;

const numbersOf = (rows, ids) =>
  rows.flatMap(({ id }, index) => (ids.has(id) ? [] : [index + 1]));

// R10. note says what is missing, or why it is left out. noRelease: a story on the
// map has no release yet. notOnMap is the line under the map, or ''.
export function mapOf(map) {
  const stuck = stuckAt(map);
  const activities = map.activities
    .filter(({ text }) => isFilled(text))
    .map((activity) => ({
      id: activity.id,
      text: activity.text.trim(),
      note: activityNote(activity, stuck, map.steps),
      steps: map.steps
        .filter((step) => step.activity === activity.id)
        .map((step) => {
          const stories = map.stories
            .filter((story) => story.step === step.id)
            .map((story) => ({
              id: story.id,
              text: wordsOf(story),
              release: story.release,
            }));
          return {
            id: step.id,
            text: wordsOf(step),
            note: stepNote(step, stories, activity),
            stories,
          };
        }),
    }));
  const steps = activities.flatMap((activity) => activity.steps);
  const stories = steps.flatMap((step) => step.stories);
  const idsOf = (rows) => new Set(rows.map(({ id }) => id));
  const missing = [
    numbered('story', 'stories', numbersOf(map.stories, idsOf(stories))),
    numbered('step', 'steps', numbersOf(map.steps, idsOf(steps))),
  ].filter(Boolean);
  return {
    activities,
    releases: map.releases.map((release) => ({
      id: release.id,
      text: wordsOf(release),
    })),
    noRelease: stories.some(({ release }) => release === ''),
    notOnMap:
      missing.length > 0 ? `Not on the map yet: ${missing.join(' and ')}.` : '',
  };
}

// The rows of the map: its releases, and one for the stories without any.
export const rowsOf = ({ releases, noRelease }) =>
  noRelease ? [...releases, { id: '', text: 'No release yet' }] : releases;

// R11. What "Copy map" copies.
export function mapText(map) {
  const shown = mapOf(map);
  return rowsOf(shown)
    .map((release) => {
      const parts = shown.activities.map(({ text, steps }) => {
        const lines = steps.flatMap((step) => {
          const own = step.stories.filter((one) => one.release === release.id);
          return own.length > 0
            ? [
                `- ${toMarkdownText(step.text)}`,
                ...own.map((story) => `  - ${toMarkdownText(story.text)}`),
              ]
            : [];
        });
        return (
          lines.length > 0 &&
          `### ${toMarkdownText(text)}\n\n${lines.join('\n')}`
        );
      });
      const filled = parts.filter(Boolean);
      return (
        filled.length > 0 &&
        [`## ${toMarkdownText(release.text)}`, ...filled].join('\n\n')
      );
    })
    .filter(Boolean)
    .join('\n\n');
}
