import { createCard } from './logic.js';

// A Ready card for the tests, with other parts if they are given.
export const readyCard = (parts = {}) => ({
  ...createCard('card-1', '2027-04-01T09:00:00.000Z'),
  title: 'On-time delivery',
  kind: 'share',
  what: 'Orders delivered on the promised day',
  outOf: 'all orders delivered',
  leftOut: 'Canceled orders',
  source: 'Delivery system',
  every: 'month',
  better: 'higher',
  baseline: '82',
  baselineFrom: 'March 2027',
  target: '95',
  targetBy: 'December 2027',
  owner: 'Delivery manager',
  watch: 'Drivers may rush. Watch damaged parcels',
  ...parts,
});

export const orders = (parts = {}) =>
  readyCard({
    title: 'Returned orders',
    kind: 'number',
    what: 'Orders sent back',
    outOf: '',
    unit: 'orders',
    better: 'lower',
    baseline: '1200',
    target: '900',
    ...parts,
  });
