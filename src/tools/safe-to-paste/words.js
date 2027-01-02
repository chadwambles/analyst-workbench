// The made-up words: rule R11 in specs/safe-to-paste.md.

// What each kind is called in the text, and what it is in a count: one and several.
export const KINDS = {
  email: ['Email', 'email address', 'email addresses'],
  phone: ['Phone', 'phone number', 'phone numbers'],
  card: ['Card', 'card number', 'card numbers'],
  iban: ['Account', 'IBAN', 'IBANs'],
  account: ['Account', 'account number', 'account numbers'],
  ssn: ['ID', 'Social Security number', 'Social Security numbers'],
  itin: ['ID', 'tax number', 'tax numbers'],
  ip: ['IP address', 'IP address', 'IP addresses'],
  link: ['Link', 'link with a key', 'links with a key'],
  privatekey: ['Key', 'private key', 'private keys'],
  password: ['Password', 'password', 'passwords'],
  key: ['Key', 'key', 'keys'],
  name: ['Person', 'name', 'names'],
  company: ['Company', 'company', 'companies'],
  street: ['Address', 'street', 'streets'],
  birth: ['Date', 'date of birth', 'dates of birth'],
  number: ['ID', 'customer or case number', 'customer or case numbers'],
  own: ['Other', 'word of your own', 'words of your own'],
};
const OWN = {
  person: 'Person',
  company: 'Company',
  project: 'Project',
  place: 'Place',
  other: 'Other',
};
export const labelOf = ({ kind, ownKind }) =>
  kind === 'own' ? (OWN[ownKind] ?? 'Other') : KINDS[kind][0];
// Keys and passwords never come back.
export const staysHidden = ({ kind }) =>
  ['key', 'privatekey', 'password'].includes(kind);

export const LABELS = [
  ...new Set([
    ...Object.values(KINDS).map(([label]) => label),
    ...Object.values(OWN),
  ]),
];
const EXACT = new RegExp(`\\[(${LABELS.join('|')}) ([1-9]\\d{0,4})\\]`, 'g');
// [{ word, label, number, from, to }] of each made-up word in a text, exactly as the tool
// writes them.
export const wordsIn = (text) =>
  [...text.matchAll(EXACT)].map(({ 0: word, 1: label, 2: number, index }) => ({
    word,
    label,
    number: Number(number),
    from: index,
    to: index + word.length,
  }));

// What an AI can make of a label in another language. Without accents, in small letters.
const TRANSLATED = {
  Email: 'email address|e-mail|correo|courriel|mail',
  Phone: 'phone number|telefono|telefon|telephone|telefoon|telefone',
  Card: 'card number|tarjeta|karte|carte|kaart|carta|cartao',
  Account: 'account number|cuenta|konto|compte|rekening|conto|conta',
  ID: 'id',
  Address: 'direccion|adresse|adres|indirizzo|endereco',
  'IP address': 'direccion ip|ip-adresse|ip-adres|adresse ip|ip address|ip',
  Company: 'empresa|firma|unternehmen|bedrijf|entreprise|societe|azienda',
  Project: 'proyecto|projekt|projet|progetto|projeto',
  Place: 'lugar|ort|lieu|plaats|luogo|local',
  Date: 'fecha|datum|data',
  Link: 'enlace|lien|collegamento',
  Key: 'clave|schlussel|cle|sleutel|chiave|chave',
  Password: 'contrasena|passwort|wachtwoord|mot de passe|senha',
  Other: 'otro|andere|autre|overig|altro|outro',
  Person: 'name|persona|persoon|personne|pessoa|people',
};
const plain = (text) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const NAMES = new Map(
  LABELS.flatMap((label) =>
    [label, `${label}s`, ...(TRANSLATED[label]?.split('|') ?? [])].map(
      (name) => [plain(name), label],
    ),
  ),
);
const COUNTED =
  'one two three four five six seven eight nine ten eleven twelve'.split(' ');
const ALMOST =
  /([[(])?[ \t]?(?<![\p{L}\p{N}])((?:\p{L}[\p{L}\p{M}-]{1,14})(?: (?:IP|address|number|de passe))?)([\s_:#-]{0,3})(?:(\d{1,4})|(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve))(?![\p{L}\p{N}])((?:,? ?(?:and|&|,|-) ?\d{1,4})*)[ \t]?([\])])?/giu;

// What looks like a made-up word and isn't exact: [{ from, to, words, word }], with the
// word that it fits, or ''. given: the words that this page gave.
export function almostIn(text, exact, given) {
  const taken = new Set(exact.map(({ from }) => from));
  const found = [];
  for (const match of text.matchAll(ALMOST)) {
    const [all, open, name, between, digits, counted, more, close] = match;
    if (taken.has(match.index)) continue;
    const label = NAMES.get(plain(name));
    if (!label) continue;
    const number = digits
      ? Number(digits)
      : COUNTED.indexOf(counted.toLowerCase()) + 1;
    const word = `[${label} ${number}]`;
    const fits = !more && given.has(word);
    // "person 1" in a sentence is ordinary. "Person 1" is, unless the page gave it.
    const isMarked = open || close || between === '_';
    if (!isMarked && !(fits && digits && /^\p{Lu}/u.test(name))) continue;
    const start = match.index + all.length - all.trimStart().length;
    const words = all.trim();
    found.push({
      from: start,
      to: start + words.length,
      words,
      word: fits ? word : '',
    });
  }
  return found;
}
