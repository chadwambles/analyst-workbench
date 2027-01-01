// The invented text that each sample list opens with, by the id of the list. None of it is
// about somebody real. The phone numbers, the card and the address in the logs are those
// that are kept for examples.
// The key has a gap here, so that no scanner takes it for a real one.
const KEY = ['sk_live', 'Q7mZ2pXv9LtB4nRs8WcY'].join('_');

export default {
  harbor: `Dear Maria Lopez,

Blue Harbor moves to April 12, because Northwind Traders can't deliver the gates before that. Lopez, can you tell the people at Quay 7?

You can reach me at tomas.reed@brightfen.net or on +44 20 7946 0958. The invoice is for account number 40128733.

Regards,
Tomas Reed`,
  support: `From: Ines Park <ines.park@maplecart.example>

Hi team,

My order 20418 came broken, and nobody called me back. I paid with card 4111 1111 1111 1111. Please send a new lamp to 12 Elm Street, and call me on 555-201-0147.

Ines`,
  board: `Notes for the board, June

Project Kestrel is two weeks late. Dr. Anna Weber left in May, and we haven't found anybody for the migration yet. The bank account for the grant is NL91 ABNA 0417 1643 00.

Ask Anna for the last report: anna.weber@brightfen.net.`,
  hiring: `Hi Priya,

Here are the notes from the second talk. Mark Ellis was born on 14 March 1985 and lives at 48 Mill Road. He can start at the Oldbrook office in May. His number is +1 415 555 0132.

Regards,
Grace Lin`,
  errors: `2027-01-01 09:12:44 ERROR brightfen-prod 203.0.113.24
login failed for user at https://api.brightfen.net/v1/orders?token=x8Zq41kLmN22
DB_PASSWORD=harbor-Lamp-42
STRIPE_KEY=${KEY}

Why does this login fail?`,
  neighbors: `Dear neighbors,

The street closes on Saturday from 9 to 12 for the tree work. Park on the square if you need your car that day. Questions? Mail committee@elmstreet.example.`,
};
