// How many names the rules found in the closed half of the questions, the first time that it
// was opened. A later repair doesn't change these. Before step 82.8 they are not known.
const FOUND = null;

const SO = FOUND
  ? ` In our test with made-up English texts it found ${FOUND.found} of ${FOUND.names} names, on ${FOUND.day}.`
  : '';
export default `Names can't be found completely.${SO} In your text it can be fewer, above all with names that aren't common in English.`;
