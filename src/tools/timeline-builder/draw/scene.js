// What is on a timeline, and nothing else: the events with a date, and the lanes and
// eras. Not the reasons, not what was found, not the events without a date. The screen,
// the picture and the web page all draw from this.
import { isFilled } from '../../../lib/sheet/work.js';
import { dateWords, firstDay, isDay, lastDay, readDate } from '../dates.js';
import { placed } from '../findings.js';

const wordsOf = (start, end) => {
  if (end) {
    const [first, last] = [dateWords(start), dateWords(end)];
    return first === last && !isDay(start)
      ? `All of ${first}`
      : `${first} to ${last}`;
  }
  return isDay(start) ? dateWords(start) : `Some time in ${dateWords(start)}`;
};

const tookOf = (start, end) => {
  if (!end || !isDay(start) || !isDay(end)) return '';
  const days = firstDay(end) - firstDay(start) + 1;
  return `Took ${days.toLocaleString('en-US')} ${days === 1 ? 'day' : 'days'}`;
};

// { title, isToday, events, lanes, eras }.
// event: { id, name, detail, color, from, to, isDay, isVague, when, took, lane, era }.
// from and to are the numbers of its days. lane and era are ids, or ''.
// lane: { id, name, color }. era: { id, name, color, from, to, when }.
export function sceneOf(timeline) {
  const eras = timeline.eras
    .flatMap(({ id, name, color, start, end }) => {
      const [from, to] = [readDate(start), readDate(end)];
      if (from.status !== 'ok' || to.status !== 'ok') return [];
      const [first, last] = [firstDay(from), lastDay(to)];
      if (last < first) return [];
      return [
        {
          id,
          name: name.trim(),
          color,
          from: first,
          to: last,
          when: wordsOf(from, to),
        },
      ];
    })
    .sort((a, b) => a.from - b.from);
  const lanes = timeline.lanes
    .filter(({ name }) => isFilled(name))
    .map(({ id, name, color }) => ({ id, name: name.trim(), color }));
  const events = placed(timeline).map(({ event, start, end }) => {
    const [from, to] = [firstDay(start), lastDay(end ?? start)];
    const lane = lanes.find(({ id }) => id === event.lane);
    // The era that started last before it, or else one that it is partly in.
    const era =
      eras.findLast((one) => from >= one.from && from <= one.to) ??
      eras.find((one) => from <= one.to && to >= one.from);
    return {
      id: event.id,
      name: event.name.trim(),
      detail: event.detail.trim(),
      color: event.color || lane?.color || '',
      from,
      to,
      isDay: !end && isDay(start),
      isVague: !end && !isDay(start),
      when: wordsOf(start, end),
      took: tookOf(start, end),
      lane: lane?.id ?? '',
      era: era?.id ?? '',
    };
  });
  return {
    title: timeline.title,
    isToday: timeline.today === 'yes',
    events,
    lanes,
    eras,
  };
}
