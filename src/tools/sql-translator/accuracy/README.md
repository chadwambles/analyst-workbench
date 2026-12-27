# The accuracy test of the SQL translator

Rule R19 in `specs/sql-translator.md`.

- `databases.json`: three made-up databases, with their tables and their data.
- `open.json`: 100 questions, used while building.
- `closed.json`: 100 questions that nobody reads until step 66.6. Don't open it, don't search in it and don't print from it. `closed.test.js` holds its fingerprint, so a change would show.

An agent that never saw the code wrote the questions and the right SQL for each, before any code that reads questions was here. "Today" is November 18, 2026. Each question has what it expects: SQL, a question back, or to be turned down.
