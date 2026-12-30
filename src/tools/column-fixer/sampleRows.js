// The invented values of the samples, as they are pasted: { [paste]: values }. sample.json
// says which sample has which paste.
const times = (count, make) =>
  Array.from({ length: count }, (_, at) => make(at));
const two = (number) => String(number).padStart(2, '0');
// The same every time, and not in order.
const day = (at, most = 28) => ((at * 11) % most) + 1;
const month = (at) => (Math.floor(at / 5) % 12) + 1;
const put = (values, others) => {
  const all = [...values];
  for (const [line, value] of others) all[line - 1] = value;
  return all;
};

// Line 1 is a heading, so line 2 is the first date.
const oldSystem = put(
  times(343, (at) =>
    at % 9 === 4
      ? `2027-${two(month(at))}-${two(day(at))}`
      : `${day(at, 12)}/${month(at)}/2027`,
  ),
  [
    [1, 'Order date'],
    [17, '14/3/2027'],
    [28, '22/3/2027'],
    [31, '31/4/2027'],
    [44, 'cancelled'],
    [60, ''],
    [71, '30/2/2027'],
    [85, 'cancelled'],
    [103, '19 March 2027'],
    [118, 'see note'],
    [140, '31/6/2027'],
    [152, ''],
    [166, 'cancelled'],
    [201, 'cancelled'],
    [214, '29/2/2027'],
    [230, 'see note'],
    [255, 'cancelled'],
    [270, 'cancelled'],
    [301, 'cancelled'],
  ],
);
const amounts = put(
  times(96, (at) => {
    const cents = two((at * 37) % 100);
    const whole = 100 + ((at * 7919) % 9000);
    return whole > 999
      ? `${Math.floor(whole / 1000)}.${String(whole % 1000).padStart(3, '0')},${cents}`
      : `${whole},${cents}`;
  }),
  [
    [12, '(500)'],
    [40, '1 200'],
    [77, '-85,50'],
  ],
);
const offices = put(
  times(60, (at) => `${day(at, 12)}/${month(at)}/2027`),
  [
    [4, '14/3/2027'],
    [9, '3/14/2027'],
    [22, '28/1/2027'],
    [35, '11/30/2027'],
  ],
);

export default {
  'old-system': oldSystem,
  invoices: amounts,
  offices,
  website: put(
    times(48, (at) => `${day(at, 12)}/${month(at)}/2027`),
    [
      [1, 'Signed up'],
      [2, '3/4/2027'],
    ],
  ),
  meters: times(
    24,
    (at) => `${((at * 7) % 9) + 1},${String(234 + ((at * 91) % 700))}`,
  ),
  members: [
    ...['14.3.31', '2.11.58', '27.6.04', '19.9.72', '30.1.45', '8.12.99'],
    ...['23.5.61', '16.7.12', '5.10.38', '21.2.80'],
  ],
  // Somebody opened a part of it in a sheet, and that part became numbers of days.
  bookings: put(
    times(40, (at) => `2027-${two(month(at))}-${two(day(at))}`),
    [
      [13, '46461'],
      [14, '46462'],
      [26, '46475'],
    ],
  ),
  budgets: [
    ...['$1,200.00', '$850.00', '€2,400.50', '$12,000.00', '€640.00'],
    ...['$75.25', '$3,310.00', '€9,900.00', '$410.10', '$2,000.00'],
  ],
  products: [
    ...['00123', '00418', '00207', '1050', '2210', '1875', '5 kg', '3 kg'],
    ...['990', '1420', '4012345678901234', '4012345678905678', '870'],
  ],
  growth: ['12%', '4.5%', '-3%', '0.8%', '15%', '7.25%', '-1.5%', '22%'],
  phone: ['Q1', '4 March 2027', '250', 'soon', '1200', 'May 2, 2027', '75'],
};
