// Words that everyone reads in their own way. Rule R11 in
// specs/requirement-checker.md.
export const VAGUE = [
  'fast|quick|quickly|rapid|rapidly|slow|soon|timely|promptly|immediately|instantly|as soon as possible|asap|real time|real-time',
  'often|sometimes|regularly|periodically|occasionally|frequently|usually|normally|typically',
  'easy|easily|simple|simply|user-friendly|user friendly|intuitive|friendly|convenient|seamless|seamlessly|modern|nice|attractive|clear|clearly',
  'good|better|best|high quality|robust|reliable|reliably|flexible|scalable|efficient|efficiently|effective|effectively|secure|securely|stable|state of the art|properly|correctly',
  'some|several|many|few|various|enough|sufficient|sufficiently|adequate|adequately|reasonable|reasonably|large|small|significant|significantly|approximately|roughly|minimal',
  'etc|and so on|appropriate|appropriately|suitable|relevant|normal|usual|typical|if possible|where possible|if needed|as needed|where needed|if necessary|when necessary|where necessary|as necessary|as required|if appropriate|as appropriate|optimize|optimise|maximize|maximise|minimize|minimise',
]
  .join('|')
  .split('|');
