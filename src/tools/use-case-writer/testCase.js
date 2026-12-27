import { createItem, newRow } from '../../lib/sheet/work.js';
import { sheet } from './logic.js';

export const DECLINED = {
  when: 'The card is declined',
  step: 2,
  then: 'The shop asks for another card',
  ends: 'back',
  back: 2,
};

const idOf = (number) => (number ? `s${number}` : '');

// A use case for the tests of this folder and of e2e, Ready apart from what is
// given. steps: [text or parts], done by the customer unless they say otherwise.
// paths: [parts], where step and back are the number of a step. The ids are s1, s2
// and p1, p2.
export const caseOf = (
  fields = {},
  steps = ['Chooses a gift', 'Pays'],
  paths = [DECLINED],
) => ({
  ...createItem(sheet, 'mine', '2027-05-20T09:00:00.000Z'),
  title: 'Mine',
  who: 'Customer',
  goal: 'Send a gift to a friend',
  after: 'The gift is paid for',
  ...fields,
  steps: steps.map((step, index) =>
    newRow(sheet, 'steps', `s${index + 1}`, {
      who: 'Customer',
      ...(typeof step === 'string' ? { text: step } : step),
    }),
  ),
  paths: paths.map(({ step, back, ...parts }, index) =>
    newRow(sheet, 'paths', `p${index + 1}`, {
      ...parts,
      step: idOf(step),
      back: idOf(back),
    }),
  ),
});

// The use case under "Exports" in the spec.
export const GIFT = caseOf(
  {
    title: 'Send a gift',
    after: 'The gift is paid for, and the friend gets a message',
  },
  [
    'Chooses a gift',
    "Gives the friend's address",
    'Pays',
    { text: 'Sends the friend a message', who: 'Shop' },
  ],
  [
    { ...DECLINED, step: 3, back: 3 },
    {
      when: "We don't deliver to that country",
      step: 2,
      then: 'The shop says so, and keeps the gift in the cart',
      ends: 'end',
    },
  ],
);
export const GIFT_TEXT = `## Send a gift

- **Who:** Customer
- **What they want:** Send a gift to a friend
- **What is true after:** The gift is paid for, and the friend gets a message

### Steps

| What happens | Who does it | Keep it because | Found |
| --- | --- | --- | --- |
| Chooses a gift | Customer |  |  |
| Gives the friend's address | Customer |  |  |
| Pays | Customer |  |  |
| Sends the friend a message | Shop |  |  |

### Paths

| What else can happen | At step | What happens then | After that | Back to step |
| --- | --- | --- | --- | --- |
| The card is declined | 3. Pays | The shop asks for another card | Goes back to a step | 3. Pays |
| We don't deliver to that country | 2. Gives the friend's address | The shop says so, and keeps the gift in the cart | It ends there |  |
`;

// The same use case as people read it, see R12.
export const GIFT_COPY = `# Send a gift

- **Who:** Customer
- **What they want:** Send a gift to a friend
- **What is true after:** The gift is paid for, and the friend gets a message

## Main path

1. Customer: Chooses a gift
2. Customer: Gives the friend's address
3. Customer: Pays
4. Shop: Sends the friend a message

## What else can happen

- At step 3: The card is declined. The shop asks for another card. Back to step 3.
- At step 2: We don't deliver to that country. The shop says so, and keeps the gift in the cart. It ends there.`;
export const GIFT_PLAIN = `Send a gift

Who: Customer
What they want: Send a gift to a friend
What is true after: The gift is paid for, and the friend gets a message

Main path
1. Customer: Chooses a gift
2. Customer: Gives the friend's address
3. Customer: Pays
4. Shop: Sends the friend a message

What else can happen
- At step 3: The card is declined. The shop asks for another card. Back to step 3.
- At step 2: We don't deliver to that country. The shop says so, and keeps the gift in the cart. It ends there.`;
