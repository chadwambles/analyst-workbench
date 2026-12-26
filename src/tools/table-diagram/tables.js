// Which tables and links the columns make. Rule R8 in specs/table-diagram.md.
import { isFilled } from '../../lib/sheet/work.js';

// A database sees "Orders" and "orders" as the same.
export const plain = (name) => name.trim().toLowerCase();

// Many things ask for these on every change, and a list of 300 columns is long.
const kept = new WeakMap();
function readAll(diagram) {
  if (!kept.has(diagram)) kept.set(diagram, read(diagram));
  return kept.get(diagram);
}

function read({ columns }) {
  const tables = new Map();
  for (const row of columns) {
    if (!isFilled(row.table) || !isFilled(row.name)) continue;
    const key = plain(row.table);
    if (!tables.has(key))
      tables.set(key, { name: row.table.trim(), columns: [] });
    tables.get(key).columns.push(row);
  }
  // Whether all of this is a table's name, such as shop.customers next to shop.orders.
  const isWholeName = (text) => {
    const parts = plain(text).split('.');
    return [...tables.keys()].some((name) => {
      const own = name.split('.');
      return own.length >= parts.length && own[0] === parts[0];
    });
  };

  function goal(text) {
    const typed = text.trim();
    const own = tables.get(plain(typed));
    if (own) return { to: own.name, toColumn: '', isThere: true };
    const period = typed.lastIndexOf('.');
    const before = typed.slice(0, Math.max(period, 0)).trim();
    const table = tables.get(plain(before));
    if (table) {
      const toColumn = typed.slice(period + 1).trim();
      return { to: table.name, toColumn, isThere: true };
    }
    const isWhole = before === '' || isWholeName(typed);
    return { to: isWhole ? typed : before, toColumn: '', isThere: false };
  }

  const links = [];
  for (const { name, columns: rows } of tables.values()) {
    for (const row of rows) {
      if (isFilled(row.to)) {
        links.push({
          column: row,
          from: name,
          ...goal(row.to),
          kind: row.link,
        });
      }
    }
  }
  const order = new Map(columns.map((row, index) => [row, index]));
  links.sort((a, b) => order.get(a.column) - order.get(b.column));

  // The tables that a link goes to and that aren't in the list.
  const missing = new Map();
  for (const { to, isThere } of links) {
    if (!isThere && !missing.has(plain(to))) missing.set(plain(to), to);
  }
  return {
    tables: [...tables.values()],
    links,
    missing: [...missing.values()],
  };
}

export const tablesOf = (diagram) => readAll(diagram).tables;
export const linksOf = (diagram) => readAll(diagram).links;
export const missingOf = (diagram) => readAll(diagram).missing;
