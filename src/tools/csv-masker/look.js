// R9 in specs/csv-masker.md: what a column looks like. It never says what is in it.
import { isFilled } from '../../lib/sheet/work.js';
import { readValue } from '../../lib/readValue.js';

// Only from the start of a word, because a long cell would take seconds otherwise.
const EMAIL =
  /(?<![^\s@<>"',;:()])[^\s@<>"',;:()]+@[^\s@<>"',;:()]+\.[^\s@<>"',;:()]{2,}/;
export const SOCIAL = /(?<!\d)\d{3}-\d{2}-\d{4}(?!\d)/;
const IP =
  /(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?![\d.])/;
// Also with an extension stuck to it: 212-555-0142x204.
const PHONE =
  /(?<![\p{L}\d])(?:\+|\(\+?)?\d(?:[\s().\-/\u2010-\u2013]{0,3}\d){8,14}(?=[xX]\.?\s?\d|[eE][xX][tT]\.?\s?\d|[^\p{L}\d]|$)/gu;
// "GB29 NWBK 6016 1331 9268 19".
const IBAN =
  /(?<![A-Z\d])[A-Z]{2}\d{2}(?: ?[A-Z\d]{4}){2,7}(?: ?[A-Z\d]{1,4})?(?![A-Z\d])/g;
const STREET =
  /^\d+[a-z]?,? .*\b(?:st|street|ave|avenue|rd|road|blvd|boulevard|ln|lane|dr|drive|ct|court|pl|place|way|sq|square|hwy|highway|pkwy|parkway|ter|terrace|cir|circle)\b/i;

// The check digit that all cards have.
export function isCard(text) {
  const digits = text.replace(/[ -]/g, '');
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0;
  for (const [index, digit] of [...digits].reverse().entries()) {
    const value = Number(digit) * (index % 2 === 0 ? 1 : 2);
    sum += value > 9 ? value - 9 : value;
  }
  return sum % 10 === 0;
}

// Also with its expiry date: "4539 8637 5352 0553 12/28".
const isCardCell = (text) =>
  isCard(text.replace(/\s+(?:exp\.?\s*)?\d{1,2}\/\d{2,4}$/i, ''));

const isDate = (text) => readValue(text).kind === 'date';

export const hasPhone = (text) =>
  (text.replace(IBAN, ' ').match(PHONE) ?? []).some((found) => {
    const number = found.trim();
    return (
      /[^\d]/.test(number) &&
      !isDate(number) &&
      !SOCIAL.test(number) &&
      !IP.test(number) &&
      !isCard(number) &&
      // 1234567.8901 is a number.
      !/^\d+\.\d+$/.test(number) &&
      // 2027-05-03 10:15 is a date, and so is 5/3/2027 10:15.
      !/^\d{4}-\d{1,2}-\d{1,2}\b/.test(number) &&
      !/^(?:\d{4}([/.])\d{1,2}\1\d{1,2}|\d{1,2}([/.])\d{1,2}\2\d{4})\s\d{1,2}$/.test(
        number,
      )
    );
  });

// "From" and "To" in a call log. The words say nothing by themselves, so the cells
// decide.
const SIDE_OF_CALL = /^ (?:calls? )?(?:from|to)(?: (?:number|no|nr))? $/;
// What a phone system writes when a caller shows no number.
const NO_NUMBER =
  /^(?:anonymous|unknown|private|restricted|blocked|withheld|unavailable|voicemail)(?: (?:number|caller))?$/i;
const HOUR = '(?:[01]\\d|2[0-4])';
const MONTH = '(?:0[1-9]|1[0-2])';
const DAY = '(?:0[1-9]|[12]\\d|3[01])';
const YEAR = '(?:19|20|99)\\d\\d';
// "2027050310", "202705031015", "20270503101500" and "030520271015".
const DATE_AND_TIME = new RegExp(
  `^(?:${YEAR}${MONTH}${DAY}${HOUR}(?:[0-5]\\d){0,2}|(?:${MONTH}${DAY}|${DAY}${MONTH})${YEAR}${HOUR}[0-5]\\d(?:[0-5]\\d)?)$`,
);
// Not one that starts with a 1, except in North America with 11 digits: those can be
// seconds or milliseconds since 1970. And 9999999999 is a limit, not a phone number.
const isPlainPhone = (number) =>
  /^(?:1[2-9]\d{9}|(?!(\d)\1+$)[02-9]\d{9,14})$/.test(number) &&
  !DATE_AND_TIME.test(number);
// The headings and the cells together. A name or a sentence between the numbers has
// to be read as before, and so has a column that is mostly dates or prices.
function isSideOfCalls(words, filled) {
  if (!SIDE_OF_CALL.test(words)) return false;
  const isUsual = (text) =>
    !/\p{L}/u.test(text) ||
    NO_NUMBER.test(text) ||
    readValue(text).kind === 'none';
  if (!filled.every(isUsual)) return false;
  const long = filled
    .map((text) => text.replace(/^\+|\.0$/g, ''))
    .filter((text) => /^\d{8,}$/.test(text));
  return long.filter(isPlainPhone).length > long.length / 2;
}

// "customerEmail", "customer_email" and "Customer email" are the same words.
const wordsOf = (heading) =>
  ` ${heading
    // The way a ticket system writes a heading that somebody added.
    .replace(/^Custom field \(/, '(')
    .replace(/IDs\b/g, 'Ids')
    .replace(/(\p{Ll}|\d)(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/ø/g, 'o')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()} `;
const hasWord = (list) => {
  const pattern = new RegExp(
    ` (?:${list.trim().replace(/\s*\|\s*/g, '|')})(?= )`,
  );
  return (words) => pattern.test(words);
};

const IN_HEADING = {
  email: hasWord('e ?mails? | mail | email ?address(?:es)?'),
  card: hasWord(
    '(?:credit|debit|bank|payment) ?cards? | card (?:number|no|nr) | cardnumber | card (?:last|ending|end) | card ?last ?(?:4|four) | cards?(?= $) | cc (?:number|no|nr) | ccn | pan | cvv | cvc',
  ),
  phone: hasWord(
    'phones? | phone ?(?:number|no) | contact (?:number|no|nr) | telephone | tel | mobile | cell | cellphone | fax | whatsapp | msisdn | ani | cli | callback(?= $) | callback (?:number|no) | diall?ed(?! by) | (?:calling|called) (?:party(?! name)|number|no)',
  ),
  id: hasWord(
    'ids? | id ?numbers? | (?:member|employee|customer|client|patient|user|account|order|person|student|staff)id | uuid | guid | identifier | ssn ?4? | last ?(?:4|four)(?: digits)?(?= $) | social security | social | ein | tin | itin | tax (?:number|no) | passport | licen[sc]e | visa | accounts?(?! (?:holder|name|owner|manager)) | acct | iban | swift | bic | routing | user ?names? | user | login | handle | nickname | password | pin | token | badge | mrn | nhs | medicare | payroll (?:number|no|nr|id) | bsn | upn | ni (?:number|no) | vat | ip | mac | device | vin | plate | (?:member|employee|customer|client|patient|staff|student|teacher|candidate|pupil|policy|case|claim|record|reference|ref|order|invoice|serial|tracking) (?:number|no|nr|code|key) | (?:member|employee|customer|client|patient|student)(?:number|no)',
  ),
  birth: hasWord(
    'birth | geb | births | birth ?da(?:y|te) | born | dob | d o b | d of b | do b | birth ?dt | bday | b day | bdate | date of birth | geburtsdatum | geboortedatum | naissance | nacimiento | nascita | nascimento | fodelsedatum | fodselsdato | syntymaaika',
  ),
  address: hasWord(
    'address(?:es)? | address ?(?:line)? ?\\d | street | addr | zip | zip ?code | post ?code | postal | postal ?code | apartment | apt | latitude | longitude | lat | lon | lng | gps | coordinates | geo | location',
  ),
  name: hasWord(
    'names? | first ?name | last ?name | full ?name | middle ?name | surname | fname | lname | forename | customers? | clients? | patients? | employees? | staff | students? | teachers? | doctors? | nurses? | managers? | owners? | contacts? | members? | persons? | people | authors? | assignees? | assigned to | sales ?reps? | agents? | supervisors? | spouse | parents? | guardian | recipients? | senders? | receivers? | buyers? | sellers? | applicants? | candidates? | guests? | tenants? | drivers? | created by | updated by | modified by | approved by | signed by | reported by | reporter | requester | respondent | participants? | payees? | payers? | beneficiar(?:y|ies) | counterpart(?:y|ies) | card ?holders? | account (?:holder|name) | (?:raised|diall?ed|opened|closed|seen|booked|requested|sent|checked|handled|entered|reviewed|taken) by | approvers? | reports to | tutors? | carers? | mother | father | next of kin | clinicians? | consultants? | gp | physicians? | therapists? | callers? | watchers? | attendees? | passengers? | landlords? | residents? | donors? | volunteers? | pupils? | child | children | siblings? | handlers? | case ?workers? | technicians? | insured | policy ?holders? | partner | dependents? | known as | husband | wife',
  ),
  text: hasWord(
    'notes? | comments? | remarks? | messages? | feedback | repl(?:y(?! to )|ies) | description | details | reasons? | explanation | free text | body | answers? | reviews? ',
  ),
};
// "Last" and "Nom" by themselves, because "Last login" and "Nom du produit" are no names.
const ALONE =
  /^ (?:(?:\p{L}+ )?(?:last|first|middle)(?: (?:nm|legal))?|noms?|nome|namn|navn|naam|nombres?|pt) $/u;
const IN_OTHER_LANGUAGES = hasWord(
  'nom de naissance | nom de jeune fille | geburtsname | geboortenaam | attendant | rufname | creator | attending | attn | kunde | teller | requested for | ptnt | prvdr | (?:beg(?:ue|u)nstigter?|zahlungspflichtiger?|auftraggeber|kontoinhaber|empf(?:ae|a)nger)s? | nachname | familienname | zuname | vorname | achternaam | voornaam | nom de famille | nom complet | prenoms? | apellidos? | cognome | sobrenome | apelidos? | nazwisko | imie | efternavn | etternavn | fornavn | efternamn | fornamn | soyad | soyadi | prijmeni | jmeno',
);
const saysPerson = (words) =>
  IN_HEADING.name(words) || ALONE.test(words) || IN_OTHER_LANGUAGES(words);
// The name of a thing, not of a person.
const THING = hasWord(
  'product | file | company | item | city | country | state | table | column | field | event | campaign | plan | store | shop | brand | project | category | department | team | region | branch | game | host | domain | server | app | page | class | course | school | sheet | type | status | count | number of | total | segment | tier | satisfaction | group | size | since | score | contact method | premium(?= $)',
);

const FIRST_NAMES = new Set(
  `aaron abdul abigail adam adrian aisha alan albert alejandro alex alexander alexandra alexis ali alice alicia alison allison amanda amber amina amir amy ana andrea andreas andrew andy angel angela anita ann anna anne annie anthony antonio anya ashley barbara beatriz ben benjamin beth betty bill bob brandon brenda brian bruce bruno bryan camila carl carla carlos carmen carol caroline catherine cecilia chad charles charlotte cheryl chris christian christina christine christopher claire clara claudia cynthia dan daniel daniela danielle david dawn deborah debra denise dennis diana diane diego dmitri donald donna dorothy douglas dylan edward eduardo elena eli elias elizabeth ella ellen emily emma eric erica erik erin ethan eva evelyn fatima felix fernando fiona frances francesca francisco frank gabriel gabriela gary george gerald gloria grace greg gregory hana hannah harold harry hassan heather helen henry hugo ian ibrahim ines ingrid irene isaac isabel isabella ivan jack jackie jacob jacqueline james jamie jan jane janet janice jason javier jean jeff jeffrey jennifer jeremy jerry jesse jessica jesus jim joan joe joel johan john johnny jon jonas jonathan jordan jorge jose joseph joshua juan juana judith judy julia julian julie jun justin karen karin karl kate katherine kathleen kathryn katie keith kelly ken kenneth kevin kim kimberly kofi kumar kyle lars laura lauren laurie leah lee leila lena leo leon leonardo leslie liam lily linda lisa logan lorenzo louis louise lucas lucia lucy luis luka luke lydia madison magnus mai manuel marco marcus margaret maria marie marilyn mario marion mark marta martha martin mary mateo matt matthew maya megan mehmet mei melanie melissa mia michael michelle miguel mike mohamed mohammed monica muhammad nadia nancy naomi natalia natalie nathan nicholas nicole nina noah nora oliver olivia omar oscar pablo pamela patricia patrick paul paula pedro peter philip pierre priya rachel rahul raj ralph ramon raymond rebecca ricardo richard rita robert roberto robin rodrigo roger ronald rosa rose roy ruben russell ruth ryan sam samantha samir samuel sandra sara sarah scott sean sergio shannon sharon shirley sofia sonia sophia sophie stella stephanie stephen steve steven stuart susan sven sylvia tamara tanya tara ted teresa terry theresa thomas tim timothy tina todd tom tomas tony tracy tyler valentina valerie vanessa vera veronica victor victoria vincent virginia walter wayne wei wendy william yan yasmin yusuf yuki zachary zara zoe`.split(
    /\s+/,
  ),
);
// Also as "Lopez, Maria" and "Dr. Maria Lopez".
function startsWithName(text) {
  const words = text
    .toLowerCase()
    .replace(/^(?:mr|mrs|ms|miss|dr|prof)\.? /, '')
    .split(/[\s.]+/);
  if (words.length > 5) return false;
  const first = /^[^,]+, ?/.test(text)
    ? text.toLowerCase().split(/, ?/)[1]?.split(/\s/)[0]
    : words[0];
  return FIRST_NAMES.has(first?.match(/^["']?(\p{L}+)["',]?$/u)?.[1] ?? '');
}

// The groups of a phone number or an IBAN are no words.
const hasManyWords = (text) =>
  text.split(/\s+/).filter((word) => /\p{L}/u.test(word)).length >= 6;
const isMeasured = (text) => {
  const { kind } = readValue(text);
  return (
    kind === 'date' ||
    kind === 'yesno' ||
    (kind === 'number' && !/^\d+$/.test(text))
  );
};
// A longer number can be somebody's.
const isMeasuredOrShort = (text) => isMeasured(text) || /^\d{1,5}$/.test(text);
const FEWEST = 20;

// "Patient notes" is text, and "Comment author" and "Contact details" are people.
const ENDS_IN_TEXT =
  / (?:(?:notes?|comments?|remarks?|messages?|feedback|repl(?:y|ies)|description|explanation|body|reviews?|answers?|reasons?|free text)(?: (?:internal|external|private|public))?|(?:comments?|notes?|feedback|messages?|remarks?) (?:from|about|for) (?!.*(?:phone|mobile|cell|tel|fax|mail|name|number|no|nr|ids?|card|account|address) )[^]+) $/;
const saysPeople = (words) =>
  saysPerson(words) && !THING(words) && !ENDS_IN_TEXT.test(words);

// Whether the heading says that people are in the column. One email address or phone
// number in it makes it look like something else, but the names are still there.
export function saysNames(name) {
  const words = wordsOf(name);
  const { email, card, phone, id } = IN_HEADING;
  return (
    saysPeople(words) && ![email, card, phone, id].some((has) => has(words))
  );
}

// "Country of birth" and "Birth name" are no dates, and "Mother date of birth" is one.
const NO_DATE = hasWord(
  'place | country | city | town | state | region | weight | length | order | lieu | pays | ville | lugar | pais | names? | surname | nom | nombre | partner | parent | mother | father | attendant | cognome | apellidos?',
);
const SAYS_DATE =
  / (?:\p{L}*(?:date|day|datum|dato|aika)|dob|d o b|d of b|birth ?dt|born|fecha|data) /u;
const saysBirth = (words) =>
  IN_HEADING.birth(words) && (SAYS_DATE.test(words) || !NO_DATE(words));
// "Shipping address name" and "Location manager" are people. "Location name" isn't.
const AT_ADDRESS =
  /(?:(?<! (?:location|street|building|site|city)) names?| (?:recipient|manager|owner|contact)) $/;
// What the heading says a column holds, whatever else is in a cell of it.
const SAID = ['phone', 'id', 'card', 'birth'];
export function saidBy(name) {
  const words = wordsOf(name);
  return SAID.filter((kind) => IN_HEADING[kind](words));
}

// Whether the heading says that people typed the text.
export const saysText = (name) =>
  IN_HEADING.text(wordsOf(name)) &&
  // "User comments" is text, and "Message ID" isn't.
  (ENDS_IN_TEXT.test(wordsOf(name)) ||
    (!saysNames(name) && saidBy(name).length === 0));

// The patterns below take seconds with thousands of spaces in a cell.
const withoutGaps = (text) => text.replace(/\s{4,}/g, '   ');

// Whether people typed the text of a column, also when it looks like something else
// because of one email address or phone number in it.
export function isTyped(name, cells) {
  const values = cells.map(withoutGaps);
  const words = wordsOf(name);
  if (saysText(name)) return true;
  if (saysNames(name) || saidBy(name).length > 0) return false;
  if (IN_HEADING.email(words) || IN_HEADING.address(words)) return false;
  const filled = values.filter(isFilled);
  return (
    filled.length > 0 &&
    filled.filter(hasManyWords).length >= filled.length / 10
  );
}

// name: the heading. values: the cells of the column. '' when nothing looks private.
export function kindOf(name, cells) {
  const values = cells.map(withoutGaps);
  const words = wordsOf(name);
  const filled = values.filter(isFilled).map((text) => text.trim());
  const share = (test) =>
    filled.length === 0 ? 0 : filled.filter(test).length / filled.length;
  const isName = saysPeople(words);

  // "Email opt in" with only "Yes" and "No" holds no email addresses.
  if (
    filled.length > 0 &&
    share((text) => readValue(text).kind === 'yesno') === 1
  )
    return '';
  // One email address or phone number in a log doesn't make it a list of them. When the
  // heading says that it's text, saysText tells that.
  const isLog =
    !IN_HEADING.text(words) &&
    share((text) => STREET.test(text)) < 0.3 &&
    isTyped(name, values);
  const orText = (kind) => (isLog ? 'text' : kind);

  if (IN_HEADING.email(words) || filled.some((text) => EMAIL.test(text))) {
    return orText('email');
  }
  if (IN_HEADING.card(words) || share(isCardCell) >= 0.5) return 'card';
  if (IN_HEADING.phone(words)) return 'phone';
  if (isSideOfCalls(words, filled)) return 'phone';
  // One odd ID can look like a phone number.
  if (
    filled.some(hasPhone) &&
    !(IN_HEADING.id(words) && share(hasPhone) < 0.5)
  ) {
    return orText('phone');
  }
  if (
    IN_HEADING.id(words) ||
    filled.some(
      (text) => SOCIAL.test(text) || IP.test(text) || text.search(IBAN) !== -1,
    )
  ) {
    return orText('id');
  }
  // "Parent birth" can be a date and a name.
  if (saysBirth(words) || (IN_HEADING.birth(words) && share(isDate) > 0.5)) {
    return 'birth';
  }
  const isNumbers = share((text) => /^#?\d+$/.test(text)) > 0.5;
  if (isName && IN_HEADING.address(words) && AT_ADDRESS.test(words)) {
    return isNumbers ? 'id' : 'name';
  }
  if (IN_HEADING.address(words) || share((text) => STREET.test(text)) >= 0.3) {
    return 'address';
  }
  // "Employee #" and "Parent" can also hold numbers.
  if (isName && isNumbers) return 'id';
  if (isName || share(startsWithName) >= 0.3) return 'name';
  // "Reply count" and "Note date" hold no text.
  if (share(hasManyWords) >= 0.1) return 'text';
  if (IN_HEADING.text(words)) {
    return share(isMeasuredOrShort) > 0.5 ? '' : 'text';
  }
  if (
    filled.length >= FEWEST &&
    new Set(filled.map((text) => text.toLowerCase())).size === filled.length &&
    !filled.some(isMeasured)
  ) {
    return 'id';
  }
  return '';
}
