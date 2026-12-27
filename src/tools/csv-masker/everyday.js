// R12a in specs/csv-masker.md: names that are also everyday words. The page asks about
// these in other words, because the word itself is often a coincidence.
export const EVERYDAY = new Set(
  `ace amber angel april art august autumn bacon baker bank banks basil bear
  berry best bird bishop black blue bridge brooks brown buddy bull bush butler
  carter case cash castle center chance charity chase cherry christmas church
  clay client cliff coffee company cook cooper crane crystal customer daisy dawn
  day dean december destiny doctor drake duke dusty east english faith farmer
  february field fields finch fish fisher forest fox french friday frost
  gardener german ginger gold good grace gray green grey group guy hall harmony
  hazel heather hill hills holly home hope house hunter irish ivy jade january
  jewel joy judge july june king knight lake lamb lane lily little long love
  major man manager march mark marshall mason may melody member men mercy miles
  monday moss nick north november nurse october office old olive page park parks
  patience pearl penny people pepper person pike pool pope porter post power
  price prince rain read reader rice rich rivers robin rock rose ruby sage sales
  salt sandy savage school september service sharp shepherd short silver skip
  sky small snow sonny south staff star sterling stone stormy street strong
  summer sunday sunny support swan sweet swift taylor team temple tower trip
  walker waters west white will winter wise wolf wood woods young
  ball bell bill bond call charge city close cost court cross data early field
  floor frank free glass grant ground hand head hospital hour keep left lock
  major matter minor open order point power press ready right river road rule rush
  sheet shop show sign speed stand start steel story street test top town
  turner ward watch water way week work year
  alexandria athens atlanta augusta austin berlin boston charlotte chelsea
  cleveland columbus dallas denver florence geneva georgia houston jackson
  jordan kent lincoln london lyon madison milan milton orlando oxford paris
  phoenix preston raleigh rochester rome santiago savannah sofia sydney
  trenton valencia victoria vienna virginia washington york`
    .trim()
    .split(/\s+/),
);

// What people type next to a name or in its place, and is no name.
export const NO_NAMES = new Set(
  `automation billing escalation inactive roommate above applicable as assigned aunt brother carer caller colleague company
  contact customer dad daughter day department desk director driver duplicate
  employee emergency family father front gmbh grandfather grandma grandmother
  grandpa guardian home household husband inc llc ltd manager mom mother mum
  neighbor neighbour night no none not nurse occupant office only owner parent
  partner patient plc previous primary provided reception receptionist same
  secondary self services shift sister son spouse staff student supervisor
  teacher temp tenant test the uncle unknown user vip visitor wife`
    .trim()
    .split(/\s+/),
);

// Shared mailboxes. Nobody is behind these by name.
export const SHARED = new Set(
  `info sales support admin administrator contact contactus hello office team help helpdesk
  service services customerservice billing accounts accounting invoices finance jobs careers
  press media marketing noreply donotreply mail email webmaster postmaster orders order shop
  store booking bookings reservations reception frontdesk feedback news newsletter security
  privacy legal abuse general enquiries inquiries questions users everyone staff`
    .trim()
    .split(/\s+/),
);
