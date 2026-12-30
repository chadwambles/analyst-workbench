// The invented rows of the samples, as they are in a file: { [opened]: { name, headings,
// rows } }. sample.json says which pivot has which rows. Every number comes from its place, so
// it is the same each time.
const times = (count, make) =>
  Array.from({ length: count }, (_, at) => make(at));
const two = (number) => String(number).padStart(2, '0');
const of = (list, at) => list[at % list.length];
const day = (at) =>
  `${2026 + Math.floor(at / 170)}-${two((at % 12) + 1)}-${two(((at * 7) % 28) + 1)}`;

const REGIONS = ['North', 'South', 'East', 'West', 'North', 'East', 'South'];
const CHANNELS = ['Shop', 'Website', 'Phone', 'Website', 'Shop', 'Website'];
const STATUS = ['Paid', 'Paid', 'Open', 'Paid', 'Refunded'];
const WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const PROJECTS = ['Move to the new desk', 'Price list', 'Help pages'];

const orders = times(340, (at) => {
  const channel = of(CHANNELS, at);
  const date = day(at);
  return [
    `O-${1001 + at}`,
    date,
    date.slice(0, 4),
    // Some orders of the website have no region.
    channel === 'Website' && at % 40 === 1 ? '' : of(REGIONS, at + (at % 3)),
    channel,
    of(STATUS, at + Math.floor(at / 9)),
    String(4001 + ((at * at) % 211)),
    (24 + ((at * 37) % 190) + (at % 4) / 4).toFixed(2),
  ];
});

export default {
  orders: {
    name: 'orders-2027.csv',
    headings: [
      'Order ID',
      'Order date',
      'Year',
      'Region',
      'Channel',
      'Status',
      'Customer ID',
      'Amount',
    ],
    rows: orders,
  },
  tickets: {
    name: 'tickets.csv',
    headings: ['Ticket', 'Opened', 'Team', 'Hours'],
    // No day is above 12, so nothing proves which comes first.
    rows: times(60, (at) => [
      `T-${two(at + 1)}`,
      `${((at + 2) % 6) + 1}/${((at * 5 + 3) % 12) + 1}/2027`,
      of(['Service desk', 'Network', 'Accounts'], at),
      String(1 + ((at * 3) % 8)),
    ]),
  },
  hours: {
    name: 'hours.csv',
    headings: ['Colleague', 'Project', 'Weekday', 'Hours'],
    rows: times(75, (at) => [
      of(['Ana Ortiz', 'Ben Carter', 'Chloe Kim', 'Dev Patel'], at),
      of(PROJECTS, at + Math.floor(at / 5)),
      of(WEEK, at),
      String(2 + ((at * 5) % 6)),
    ]),
  },
  stock: {
    name: '',
    headings: ['Product code', 'Warehouse', 'Pieces'],
    rows: times(24, (at) => [
      `00${12 + (at % 12)}`,
      of(['Harbor', 'Airport'], Math.floor(at / 12)),
      at === 5 || at === 17 ? 'n/a' : String((at * 13) % 60),
    ]),
  },
};
