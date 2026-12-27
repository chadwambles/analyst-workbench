import { useCallback, useState } from 'react';
import { newId } from '../../../lib/ids.js';
import { lookTools } from './tools.js';

// The work of one tool in a trial look, which lasts until the visitor leaves the screen.
// Nothing is saved. toolId: risk-log, vendor-scorecard or process-map. Returns
//
//   tool      see tools.js: name, words, heading, hints, titleLabel, titleLimit ...
//   items     [{ id, title, status, ready }]
//   item      the open one, or undefined when there is none
//   status, ready   of the open one
//   fields    the fields that apply: [{ part, label, prompt, value, limit, choices }]
//             choices: [[value, words]] for a dropdown
//   offered   { part, words } for a button that opens one more field, or undefined.
//             openField(part) does it
//   columns   [{ part, label, prompt, limit, main }]. main: false for a detail
//   rows      [{ id, number, findings, cells }], with a cell for each column:
//             { part, label, prompt, limit, main, value, words, choices, canEmpty,
//             isShown }. words: the value as people read it. isShown: false when it
//             does not apply to this row and is empty, so leave it out
//   next      { message, action, goTo }, or null. See goTo in tools.js
//   counts    [{ id, count, words }]
//   isFull    whether the table has no room for another row
//   focus     { row, part }, { part }, { title: true } or null: where the cursor belongs
//             after something was added or brought back. It has an id of its own
//   toasts    for Toast in components/. closeToast too
//   and what can be done: select(id), create(), duplicate(), remove(),
//   rename(text), changeField(part, value), addRow(), changeRow(id, part, value),
//   moveRow(id, place) or null, deleteRow(id), addSeveral(text), which returns a
//   problem in words or null, leave(), when the focus leaves a row or the fields, so
//   that what no longer applies can go, and notHere(what), for what the trial leaves out
export function useLookWork(toolId) {
  const tool = lookTools[toolId];
  const [data, setData] = useState(tool.sample);
  const [undoable, setUndoable] = useState(null);
  const [said, setSaid] = useState(null);
  const [focus, setFocus] = useState(null);
  // What showed in the row, or in the fields, that the visitor changes now. It stays
  // until they leave: { id, parts }. The id is of a row or of the item.
  const [kept, setKept] = useState(null);

  const all = data[tool.key];
  const item = all.find(({ id }) => id === data.selectedId) ?? all[0];
  const sendTo = (place) => setFocus({ ...place, id: newId() });
  const say = (message) => setSaid({ id: newId(), message });
  const closeToast = useCallback((id) => {
    const keepOthers = (toast) => (toast?.id === id ? null : toast);
    setUndoable(keepOthers);
    setSaid(keepOthers);
  }, []);

  function edit(change) {
    setData((current) => tool.update(current, item.id, change));
    // Taking a paste back would now lose what was just typed or chosen.
    setUndoable((toast) => (toast?.isPaste ? null : toast));
  }
  function open(one) {
    setData((current) => tool.add(current, one));
    sendTo({ title: true });
  }
  // back takes the work as it is by then, and returns it with the thing in it.
  function offerUndo(message, back, { place, isPaste } = {}) {
    setSaid(null);
    setUndoable({
      id: newId(),
      message,
      isPaste,
      action: 'Undo',
      onAction() {
        setData(back);
        setUndoable(null);
        if (place) sendTo(place);
      },
    });
  }

  const isKept = (id, part) => kept?.id === id && kept.parts.includes(part);
  const keep = (id, parts) =>
    setKept((now) => ({
      id,
      parts: now?.id === id ? [...new Set([...now.parts, ...parts])] : parts,
    }));
  const fieldLooks = item ? tool.fields(item) : [];
  const fields = fieldLooks.filter(
    ({ part, isShown = true }) => isShown || isKept(item.id, part),
  );
  const offered = fieldLooks.find(
    (field) => field.offer && !fields.includes(field),
  );
  const columns = item
    ? tool.columns(item).map((column) => ({
        main: false,
        limit: tool.limitOf(column.part),
        ...column,
      }))
    : [];
  function toCell({ options, isShown, ...column }, row) {
    const own = tool.choicesOf(column.part);
    const choices = options?.(row) ?? (own && Object.entries(own));
    const value = row[column.part];
    const words = choices
      ? (choices.find(([one]) => one === value)?.[1] ?? '')
      : value;
    return {
      ...column,
      value,
      words,
      choices,
      canEmpty: column.canEmpty ?? Boolean(own),
      isShown: isKept(row.id, column.part) || (isShown?.(row, item) ?? true),
    };
  }
  const rows = item ? tool.rowsOf(item) : [];
  const status = item && tool.statusOf(item);

  return {
    tool,
    items: all.map((one) => {
      const words = tool.statusOf(one);
      return {
        id: one.id,
        title: one.title,
        status: words,
        ready: tool.isReady(words),
      };
    }),
    item,
    status,
    ready: item ? tool.isReady(status) : false,
    fields: fields.map((field) => {
      const own = tool.fieldChoicesOf(field.part);
      return {
        ...field,
        value: item[field.part],
        limit: tool.fieldLimitOf(field.part),
        choices: own && Object.entries(own),
        canEmpty: Boolean(own),
      };
    }),
    offered: offered && { part: offered.part, words: offered.offer },
    columns,
    rows: rows.map((row, index) => ({
      id: row.id,
      number: index + 1,
      findings: tool.findingsOf(row),
      cells: columns.map((column) => toCell(column, row)),
    })),
    next: item ? tool.nextStep(item) : null,
    counts: item ? tool.counts(item) : [],
    isFull: rows.length >= tool.limit,
    focus,
    toasts: [said, undoable].filter(Boolean),
    closeToast,

    select: (id) => setData((current) => tool.select(current, id)),
    create: () => open(tool.create()),
    duplicate: () => open(tool.copy(item)),
    remove() {
      const { id } = item;
      setData((current) => tool.remove(current, id));
      offerUndo('Deleted.', (current) => tool.restore(current, data, id));
    },
    rename: (text) => edit((one) => tool.rename(one, text)),
    openField(part) {
      keep(item.id, [...fields.map((field) => field.part), part]);
      sendTo({ part });
    },
    leave: () => setKept(null),
    changeField(part, value) {
      keep(
        item.id,
        fields.map((field) => field.part),
      );
      edit((one) => tool.changeField(one, part, value));
    },
    addRow() {
      if (rows.length >= tool.limit)
        return say(
          `No more can be added. The limit is ${tool.limit} ${tool.words.rows}.`,
        );
      const id = newId();
      edit((one) => tool.addRow(one, id));
      sendTo({ row: id, part: columns[0].part });
    },
    changeRow(id, part, value) {
      const row = rows.find((one) => one.id === id);
      keep(
        id,
        columns
          .filter((column) => toCell(column, row).isShown)
          .map((column) => column.part),
      );
      edit((one) => tool.changeRow(one, id, part, value));
    },
    moveRow:
      tool.moveRow &&
      ((id, place) => edit((one) => tool.moveRow(one, id, place))),
    deleteRow(id) {
      const held = tool.hold(item, id);
      const owner = item.id;
      edit((one) => tool.deleteRow(one, id));
      offerUndo(
        'Deleted.',
        (current) =>
          tool.select(
            tool.update(current, owner, (one) => tool.restoreRow(one, held)),
            owner,
          ),
        { place: { row: id, part: columns[0].part } },
      );
    },
    addSeveral(text) {
      const { problem, after, message } = tool.addSeveral(item, text);
      if (problem) return problem;
      const before = item;
      edit(() => after);
      offerUndo(
        message,
        (current) => tool.update(current, before.id, () => before),
        { isPaste: true },
      );
      return null;
    },
    notHere: (what) => say(`${what} doesn't work on these trial pages.`),
  };
}
