# The accuracy test of the SQL translator

Rule R19 in `specs/sql-translator.md`.

- `databases.json`: three made-up databases, with their tables and their data.
- `open.json`: 100 questions, used while building.
- `closed.json`: 100 questions that nobody read until step 66.6. `closed.test.js` holds their fingerprint, so a change would show.
- `practice/`: 1,060 more questions about 28 other databases, written while building. The last seven sets were each run once before anybody fixed anything.

An agent that never saw the code wrote the questions and the right SQL for each, before any code that reads questions was here. "Today" is November 18, 2026. Each question has what it expects: SQL, a question back, or to be turned down.
