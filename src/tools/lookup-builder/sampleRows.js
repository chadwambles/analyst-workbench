// The invented rows of the samples, as they are pasted: { [paste]: { which, text } }.
// sample.json says which lookup has which paste.
const tab = (rows) => rows.map((cells) => cells.join('\t')).join('\n');
const two = (number) => String(number).padStart(2, '0');
const times = (count, make) =>
  Array.from({ length: count }, (_, at) => make(at));

const SUPPLIERS = ['Harbor Paper', 'Northside Supply', 'Bell and Sons'];
const products = times(40, (at) => `P-${two(at + 1)}`);
const gone = ['P-17', 'P-20', 'P-31'];
const prices = products
  .filter((id) => !gone.includes(id))
  .map((id, at) => [
    id,
    `Product ${at + 1}`,
    (3 + ((at * 37) % 90) / 4).toFixed(2),
    SUPPLIERS[at % 3],
  ]);

const DEPARTMENTS = ['Sales', 'Finance', 'Support', 'Warehouse'];
const badges = times(24, (at) => 1041 + at * 7);
const PEOPLE = [
  'Ana Ortiz',
  'Ben Carter',
  'Chloe Kim',
  'Dev Patel',
  'Ella Novak',
];
const DAYS = times(14, (at) => at + 1);

const both = (name, first, second) => ({
  [`${name}-1`]: { which: 'first', text: tab(first) },
  ...(second && { [`${name}-2`]: { which: 'second', text: tab(second) } }),
});

export default {
  ...both(
    'price',
    [
      ['Order', 'Product ID', 'Amount'],
      ...products.map((id, at) => [`O-${201 + at}`, id, (at % 7) + 1]),
    ],
    [
      ['ID', 'Name', 'Price', 'Supplier'],
      ...prices,
      ['P-04', 'Product 4', '7.10', 'Harbor Paper'],
    ],
  ),
  ...both(
    'badge',
    [
      ['Badge', 'Name', 'Hours'],
      ...badges.map((badge, at) => [badge, PEOPLE[at % 5], 32 + (at % 9)]),
    ],
    [
      ['Badge', 'Department'],
      ...badges.map((badge, at) => [badge, DEPARTMENTS[at % 4]]),
    ],
  ),
  ...both(
    'bands',
    [
      ['Seller', 'Amount'],
      ...times(18, (at) => [`S-${two(at + 1)}`, 1200 + at * 913]),
    ],
    [
      ['From', 'Rate'],
      ...[0, 2500, 5000, 10000, 15000].map((from, at) => [from, `${at + 1}%`]),
    ],
  ),
  ...both('course', [
    ['Course', 'Teacher'],
    ...['Excel basics', 'SQL basics', 'Writing well'].map((name, at) => [
      name,
      PEOPLE[at],
    ]),
  ]),
  ...both(
    'trip',
    [
      ['Trip', 'Day'],
      ...DAYS.map((day) => [`T-${two(day)}`, `2027-03-${two(day)}`]),
    ],
    [
      ['Date', 'Rate'],
      ...DAYS.map((day) => [
        `2027-03-${two(day)}`,
        (1.05 + day / 500).toFixed(3),
      ]),
    ],
  ),
  ...both(
    'manager',
    [
      ['Colleague', 'Team'],
      ...times(12, (at) => [PEOPLE[at % 5], DEPARTMENTS[at % 4]]),
    ],
    [
      ['Team', 'Manager'],
      ...DEPARTMENTS.map((name, at) => [name.toUpperCase(), PEOPLE[4 - at]]),
    ],
  ),
  ...both(
    'stock',
    [
      ['Order line', 'Item'],
      ...times(10, (at) => [
        `L-${at + 1}`,
        `Box ${String.fromCharCode(65 + at)}`,
      ]),
    ],
    [
      ['Item', 'In stock'],
      // The export of the warehouse has a space behind two of them.
      ...times(10, (at) => [
        `Box ${String.fromCharCode(65 + at)}${at === 3 || at === 6 ? ' ' : ''}`,
        (at * 13) % 40,
      ]),
    ],
  ),
  ...both(
    'address',
    [
      ['Invoice', 'Supplier'],
      ...times(9, (at) => [`I-${at + 1}`, SUPPLIERS[at % 3]]),
    ],
    [
      ['Supplier', 'Address'],
      ...SUPPLIERS.map((name, at) => [name, `${at + 4} Dock Street`]),
    ],
  ),
  ...both(
    'code',
    [
      ['Seller', 'Code'],
      ['Ana Ortiz', 'A*'],
      ...times(8, (at) => [PEOPLE[at % 5], `AB${at + 1}`]),
    ],
    [
      ['Team', 'Code', 'Rate'],
      ...times(8, (at) => [
        ['North', 'South'][at % 2],
        `AB${at + 1}`,
        `${(at % 5) + 1}%`,
      ]),
      ['North', 'A*', '4%'],
    ],
  ),
  ...both(
    'region',
    [
      ['Store', 'City'],
      ...times(6, (at) => [
        `Store ${at + 1}`,
        ['Elm Bay', 'Oakford', 'Pine Hill'][at % 3],
      ]),
    ],
    [
      ['City', 'Region'],
      ['Elm Bay', 'East'],
      ['Oakford', 'West'],
      ['Pine Hill', 'East'],
    ],
  ),
  ...both(
    'number',
    [
      ['Account', 'Paid'],
      ...times(8, (at) => [two(at + 1).padStart(5, '0'), 100 + at * 35]),
    ],
    [
      ['Account', 'Owner'],
      ...times(8, (at) => [two(at + 1).padStart(5, '0'), PEOPLE[at % 5]]),
    ],
  ),
};
