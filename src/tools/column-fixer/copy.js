// The clean values to paste back in a sheet. R11 in specs/column-fixer.md. looks is
// { show, comma }: how a date is written, and whether the sheet writes 1,5.

const SHOW = {
  iso: (year, month, day) => `${year}-${month}-${day}`,
  mdy: (year, month, day) => `${Number(month)}/${Number(day)}/${year}`,
  dmy: (year, month, day) => `${Number(day)}/${Number(month)}/${year}`,
};
export function shown(becomes, { show, comma }) {
  const date = /^(\d{4})-(\d{2})-(\d{2})(.*)$/.exec(becomes);
  if (date) {
    const [, year, month, day, time] = date;
    return SHOW[show](year, month, day) + time;
  }
  return comma ? becomes.replace('.', ',') : becomes;
}

// What a sheet would run. A number such as -1,234 is none of those.
const RUNS = /^\s*(?:[=@]|[+-](?![\s\d.,]*$))/;
export const asText = (rows, looks) =>
  rows
    .map(({ value, becomes }) => {
      if (becomes) return shown(becomes, looks);
      return RUNS.test(value) ? ` ${value}` : value;
    })
    .join('\n');

const escaped = (text) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
// Excel reads this style, and then keeps the cell as the text that it is.
const TEXT = ` style='mso-number-format:"\\@"'`;
export const asTable = (rows, looks) =>
  `<table>${rows
    .map(({ value, becomes }) =>
      becomes
        ? `<tr><td>${escaped(shown(becomes, looks))}</td></tr>`
        : `<tr><td${value.trim() ? TEXT : ''}>${escaped(value)}</td></tr>`,
    )
    .join('')}</table>`;
