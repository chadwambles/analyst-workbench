// The word lists of rules R8 to R11 in specs/requirement-checker.md.

export const DUTY =
  'must|shall|should|will|has to|have to|needs to|need to'.split('|');

export const PRONOUNS =
  'it|they|this|that|these|those|there|he|she|you|we|one'.split('|');

// Between the one who acts and the duty word, or between it and "be".
export const FILLERS = 'also|always|only|never|then'.split('|');

// "The total must be ...". Any other word that ends in "ed" counts too.
export const DONE =
  'sent|made|shown|done|kept|paid|written|built|given|found|read|sold|held|told|put|set|seen|chosen|taken|hidden|left|cut|drawn|bought|brought|met|run'.split(
    '|',
  );
// Here the one in front is the actor: "A guest must be allowed to cancel".
export const NOT_DONE = 'allowed|required|based|red'.split('|');

export const VERBS =
  'add|allow|approve|archive|block|calculate|cancel|change|check|close|compare|confirm|copy|create|delete|display|download|edit|email|export|hide|import|keep|let|list|lock|log|make|notify|open|pay|print|read|receive|record|refuse|reject|remove|save|search|see|select|send|show|sort|stop|store|submit|tell|track|update|upload|view|warn|write'.split(
    '|',
  );

export const LIMITS =
  'within|at least|at most|no more than|no less than|more than|less than|fewer than|up to|faster than|slower than|longer than|shorter than|higher than|lower than'.split(
    '|',
  );
// The number of these can also stand in front: "a 20 kg maximum".
export const ENDS = 'maximum|minimum'.split('|');

export const NUMBERS =
  'zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|ninety|hundred|thousand|million|half|twice|once|a second|a minute|an hour|a day|a week|a month|a year'.split(
    '|',
  );
