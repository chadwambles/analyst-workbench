# Spec: Safe to paste

Tool id: `safe-to-paste`
Status: approved

## Purpose

Finds private things in a text and puts a made-up word in their place, before the text goes to an AI. Later it puts the real ones back in the answer. The tool's point of view: nobody can promise that a text is safe, so it never does. It says what was found, and asks the visitor to read the text once. The text and the real values are never saved.

## What the visitor can do

1. Create, rename, duplicate and delete word lists.
2. Paste a text of up to 50,000 characters, and see what looks private in it.
3. Choose for each thing: replace it, or leave it.
4. Add words of their own, such as the name of a project, and keep those in a list only if they want to.
5. Say that "Maria", "Maria Lopez" and "Lopez" are one person.
6. Copy the text with made-up words in it.
7. Paste the AI's answer, and get the real values in it again while the page is open.
8. See at a glance what each word list is still missing.
9. Export one word list or all of them.
10. Import word lists from a CSV file or pasted text.
11. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:safe-to-paste:v1`.

```
{
  "lists": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "keep": "empty or yes",
      "words": [
        {
          "id": "string, unique within the word list",
          "word": "string, up to 80 characters",
          "kind": "person, company, project, place or other"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

A word list holds up to 200 words. It is a list of the visitor's own words to look for, such as the names of their customers and projects. There can be one for each client.

**Saved:** the title of the list, also when the words are not, and whether "Keep these words on this device" is on. That is off for a new list. Only when the visitor turns it on, the words of the list and their kinds are saved too. Turning it off takes them out of what is saved at once. Under the title: "The title is saved, also when the words are not. Use one that gives nothing away."

**Never saved, and in no export, address, page title or message of the browser:** the title of the page in the browser is always "Safe to paste", never the title of the list. And the text, what was found in it, the choices, the made-up words with the real values behind them, the AI's answer, and the text with the real values back in it. They are in the memory of the page only, and gone after a refresh. They stay while the visitor looks at another page of the site in the same tab.

## Rules

### R1. Status of a word list

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
| --- | --- | --- |
| 1 | A row has no word | "Write every word" |
| 2 | Two rows have the same word, apart from capital letters and spaces | "Remove the duplicate" |
| 3 | Otherwise | "Ready to look" |

Text that is only spaces counts as empty.

A list without words of its own is "Ready to look" too, because the tool looks for the forms in R8 without any. The status is about the list, and never about the text.

### R2. Title

New word lists are added at the top of the list, titled "Untitled word list". A title can't be empty: clearing it gives "Untitled word list" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the status is "Ready to look" the callout is not shown.

| Status | Message | Button |
| --- | --- | --- |
| Write every word | Word 2 is empty. Which word is private at your work? | Go to word 2 |
| Remove the duplicate | Words 1 and 3 are the same. Which one stays? | Go to word 3 |

### R4. Counts

The bottom bar shows, for the open page: how many things are replaced ("8 replaced"), how many are left ("2 left") and how many have no choice yet ("3 to choose"). Before a text is pasted it shows the number of words in the list. Once a text is there, the bar asks for the next thing in place of the callout: "Choose what to do with "Lopez"", then "Copy the text". When names that get different words may be one person (R10), it first says: "Some names may be one person. Look at them first, or copy the text.", with a button to the first of them.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The text

"Your text" is a box to paste in, up to 50,000 characters. When more is pasted, the box keeps what was there, and a line says so.

- Above it, always: "This tool never saves the text or sends it. Your browser and computer can still keep a copy, for example in the clipboard history, or read along with an extension. A refresh or closing the tab loses it here, and with it the way to put the real values back."
- Under it: "The words it looks for, such as "password" or "Dear", are English. In another language it finds email addresses, cards, IBANs and keys, and misses much of the rest."
- On a computer, the browser asks before the page is closed or refreshed, while there is a text and once something was done on the page. On a phone it may not ask.
- "Clear everything" takes away the text, the real values and the answer. It has no Undo, because Undo would have to keep them. It asks first.
- There is one text for the whole page. Opening another word list looks at the same text with those words, and choices that were made stay. Deleting a list doesn't clear the text.
- **Every field and part of the page with private text** has `spellcheck="false"`, `autocomplete="off"`, `writingsuggestions="false"` and `translate="no"`, because browsers can send text away to check or translate it.
- When somebody leaves the site and comes back with the Back button, the page is empty.
- The text is shown as text. Nothing in it is run.

### R8. What it finds by its form

These have a fixed form. They start as "Replace". What is almost one is a suggestion (R9), so nothing of these forms is passed over without a word.

| Kind | Replaced | Suggested | Left alone |
| --- | --- | --- | --- |
| Email address | name@example.com, also in `mailto:`, between `<` and `>`, and with a period or bracket right after it, which isn't part of it | "name at example.com" and "name [at] example.com" | A handle such as @maria |
| Phone number | With + and a country code, up to 15 digits. Or 3, 3 and 4 digits where the first and the fourth are 2 to 9, with or without 1 in front. Or 7 to 15 digits after phone, tel, telephone, mobile, cell, call, fax or WhatsApp. Between digits one space, period, dash, slash or brackets | A number that starts with 0 and has 9 to 11 digits in two or more groups, one that starts with 00 and has 11 to 17, ten digits in a row, and 3, 3 and 4 digits with more space or a line break between them | Dates, amounts, versions and order numbers |
| Card number | 13 to 19 digits that start with 2 to 6, with the right check digit, one space or dash between digits at most, and not part of a longer number. With more space, periods, a line break or the cells of a table between its groups only after one of the words in the next column | The same with a wrong check digit, in groups as on a card, or after card, visa, mastercard or amex. The right one with more between its groups | Another long number with a wrong check digit, such as an order number |
| IBAN | A country of the list, the length of that country and the right check number, with or without a space, period or dash after every four signs, in capital or small letters. Also with more space in it or over two lines | A country of the list with a wrong length or check number, and at least 15 signs | A code without a country of the list |
| Account number | 6 to 17 digits, with single spaces or dashes, after account number, account no, account #, account, acct, a/c, routing number, routing no, ABA or sort code, with ":", "#", "is" or spaces in between | "account ending 4321" | An amount or a date after account, such as "account 2026" |
| US Social Security number | 123-45-6789, with dashes or spaces, or 9 digits after SSN, social security, ITIN, TIN or tax ID. Not 000, 666 or 900 to 999 in front, 00 in the middle or 0000 at the end | The same form with dashes, in a range that isn't given out | Another number with two dashes |
| ITIN | The same form, starting with 9, and 50 to 65, 70 to 88, 90 to 92 or 94 to 99 in the middle |  |  |
| IP address | IPv4 with four numbers up to 255, also with a port or a range. IPv6, also shortened with `::` | Four numbers after a program that runs on a server, such as node or MySQL: they can be its version. IPv6 without a digit, such as `dead::beef` | Four numbers right after version, v, release, build, firmware, software, section or step, or the name of a browser, a time such as 10:45:30, and `::` alone |
| Link with a key | A link with any beginning that has a name and password before the @. Or, after ?, & or #, a part whose name is or ends in token, key, secret, password, passwd, pwd, sig, signature, auth or credential. Or an address in `forms.js` with its secret in the path | `code=` and `key=` with fewer than 12 signs after them | Other links |
| Private key | From `-----BEGIN`, any words, `PRIVATE KEY` and optionally `BLOCK`, to the END line of the same kind. Also on one line with `\n` in it, and with > or spaces in front of each line. Without an end: to the first empty line after the key, or to the end of the text |  | A public key or a certificate |
| Password | What comes after password, passwd, pwd, pw, pass, passcode, passphrase or PIN and then ":" or "=", also with a quote or spaces around it. So "pass the salt" is left alone. With an opening quote up to the closing one, after passphrase to the end of the line, in a row of parts with ";" up to the ";", and otherwise up to the next space. Marks around the word or the value, such as `**Password:**` or a tag, are no part of it, and `=>`, `==` and `->` count as "=" | The same after "is" or "was", on the next line, in the next cell, in a column with that heading, after "password for the portal:", and with more words behind it |  |
| API key | A known beginning from `forms.js`, and then at least 16 letters, digits, "_", "-" or ".". A JSON Web Token. And 12 or more signs with at least one digit after "api key:", "secret:", "token:" or "Bearer". And 16 or more with letters and digits after another name of a key, such as `SECRET_KEY=`, `aws_secret_access_key =` or "the token is" | A known beginning with fewer signs after it: "Looks like the start of a key." Keys that are made to be public. Shorter words after "secret:" and the like |  |

- **The forms of keys change.** They are in one file, `forms.js`, with the address, the day, and whether the maker says it or only others do. A test fails when a day is missing. **The length is never a reason to pass a key over**, because makers change it. Beginnings that are also ordinary words need their full form.
- A key without a known beginning is only found after a word such as "key:" or "secret:", and the page says so.
- The lengths of IBANs are in `forms.js` too, with the release of the registry and the day.
- Made-up addresses such as those at example.com are found too. "password: see the vault" is found too, and can be left.
- **Signs that nobody sees** count as not there, and the spaces, dashes and digits of other scripts as ordinary ones.
- **Left alone:** what says what a password is and isn't one, such as "password: required", `<your password>` or `process.env.DB_PASS`, and "PASS: 41 tests".
- **Matches never overlap.** The longest one wins. With the same length, a key goes first, then a password, a private key, a link, and then the rest. When a long one is left, what is inside it is looked at again.

### R9. What it suggests

These can't be found for certain. They are suggestions, and start without a choice: the words of names, companies, streets, dates of birth, and numbers of a customer or a case. What is almost a form of R8 is suggested too, with its reason: "Looks like a card number, but the check digit is wrong."

- **Names:** one to four words with a capital after a title (Dr., Mrs.), after "Dear", "Hi", "Regards," or "From:", with a first name from the list, or the same words as the name in an email address that was found.
- **Companies:** words with a capital before Inc, Ltd, LLC, GmbH, B.V., S.A., Corp, plc and the like.
- **Streets:** a number with a street word, in English, and a postal code next to it.
- **Dates of birth:** a date after born, DOB, date of birth or birthday.
- **Numbers of a customer or a case:** a number or code after customer, client, patient, employee, policy, invoice, order, case, ticket or claim.
- **The visitor's own words** are found everywhere, in any letter case, as whole words. They start as "Replace". The kind of apostrophe and dash makes no difference. Where one lies over a part of a suggestion, the own word wins.
- **Not suggested:** team, all, everyone, there, customer, sir, madam, support, sales, colleagues, and days and months after a greeting. A first name that is also a word, such as Will, Mark, May or Grace, needs a second word with a capital after it, a greeting or a title. A number after customer, case or order needs at least 5 digits, or a letter and 3 digits.
- A name after `\Users\`, `/Users/` or `/home/` is suggested too.
- Next to the suggestions, always: "Names can't be found completely. In our test with made-up English texts it found [x] of [y] names, on [day]. In your text it can be fewer, above all with names that aren't common in English." The numbers are those of the first time that the closed questions were opened, and a later repair doesn't change them.

### R10. Choosing

Each match is marked in the text, with its kind. A list beside it has each value once, with how often it is there.

- For each value: "Replace" or "Leave it". For a suggestion nothing is chosen. "Replace all 6 suggestions" and "Leave these 6 as they are" answer the open ones together, with the values in sight.
- **Adding:** mark words in the text and choose "Hide this too", or type them. "Keep it in my words" puts it in the word list, and is off.
- **One person:** "Same as" joins a value with another one: "Maria", "Maria Lopez" and "Lopez" then all become `[Person 1]`. The tool suggests it when one is part of the other, and never does it by itself. Two people can be called Lopez.
- "Copy the text" is there when no value is without a choice.

### R11. The made-up words

The same value always gets the same word: `[Person 1]`, `[Email 1]`, `[Phone 1]`, `[Card 1]`, `[Account 1]`, `[ID 1]`, `[Address 1]`, `[IP address 1]`, `[Company 1]`, `[Project 1]`, `[Place 1]`, `[Date 1]`, `[Link 1]`, `[Key 1]`, `[Password 1]`, `[Other 1]`.

- IBAN, account, routing number and sort code are `[Account 1]`. Social Security number, ITIN, customer and case number are `[ID 1]`. A street is `[Address 1]`. A private key and an API key are `[Key 1]`.
- They are numbered in the order of the text, the first time. **After that, a word that was given never changes, and is never given to another value**, until "Clear everything". A value that is hidden later gets the next free number, also when it stands earlier. So an answer to an older copy never gets somebody else's name.
- When a choice is changed after "Copy the text", a line says: "You changed something after copying. Copy the text again, or an answer to the old one may not fit." When two values are joined after copying, both old words keep working.
- Capital letters and the spaces in a number make no difference, so 4111 1111 and 41111111 get the same word. In keys, passwords and links, capital letters do make a difference.
- When the text already has `[Person 1]`, the numbers start after the highest one in it.
- A new text after this one, without "Clear everything", keeps the words that are given. So a second question to the same AI has the same words. A word that this page gave before keeps its meaning in it. One that was already in the first text is never put back, and is listed as "was in your text".
- The words say nothing about the real value: not its length, its first letter or whether it is a man or a woman.

### R12. What the result says

Under the text with the made-up words:

- What was replaced, as counts: "Replaced: 2 email addresses, 1 card number and 3 names. Left: 1 phone number."
- Above the text: "With made-up words". When a value was left in, it is "With real values still in it".
- Always: "Read it once yourself. This can miss a name, and it doesn't know what is secret at your work."
- Always: "The rest of the story can still show who it is."
- When a key or a password was found: "Was this key or password ever in an email, a chat, a log or an AI? Then make a new one and switch the old one off. Taking it out of this text is not enough."
- Folded, "What this doesn't look for": "A key or password without a word such as "password:" in front of it. User names, passports and licenses, health, pay, places, other dates, and what is secret at your work. A link that anyone can open is private too. Add those yourself."
- Apart from the name of the tool, no page, button or message calls a text safe, clean, anonymous or ready to share.
- **Copy what was found** gives the same counts and the made-up words with their kinds, and never a real value: "[Person 1]: a name, 3 times." A line says so before it is pressed.

### R13. Put them back

"Put them back" has a box for the AI's answer, up to 50,000 characters, and shows it with the real values in it.

- It only replaces a word that is exactly as it was given, and all of them in one pass, so a real value with "[Person 2]" in it isn't replaced again. `[Person 1]'s` works, because the word itself is whole.
- **What it couldn't put back** is listed with its place: a word that looks like one and isn't exact, such as "Person 1", "[Person 1", "(Person 1)", "[person one]", "[Person_1]", "[Persons 1 and 2]" or a translated one, and one that was never given, such as `[Person 9]`. "Put it back here" is there when its kind and number fit one value. The visitor decides.
- Words that don't come back are named: "Not in this answer: [Person 1], [Date 2]."
- Next to the box: "Copy the answer with the copy button of the chat. Marking it with the mouse can lose the brackets, or a whole line that starts with a word such as [Person 1]."
- Always under the result: "If the AI mixed up two words, such as [Person 1] and [Person 2], this page can't see it. Read who does what."
- When a value was written in more than one way: "[Card 1] was written in 2 ways. The first one is used."
- When joined values have one word, the longest one comes back: `[Person 1]` becomes "Maria Lopez". A line says so, and another one can be chosen.
- `[Key 1]` and `[Password 1]` stay as they are. A line says: "Keys and passwords aren't put back."
- Above the result: "This has the real values again. Don't paste it into an AI." Next to "Copy the answer": "This copies the real values. They can stay in the clipboard history of your computer."
- After a refresh the box says: "The real values are gone, so nothing can be put back here. If you paste the first text again, the numbers can come out differently. Check every name before you use the result."

### R14. The same rules as the masker

The CSV masker has parts that this tool can use: email addresses, Social Security numbers, IP addresses, phone numbers, IBANs, the check digit of a card, streets and the list of first names. They move to `src/lib/private/`, and both tools read them there.

- Before and after the move, the masker gives the same answers: all its own tests pass unchanged, and a test compares a fingerprint of its answers on 2,000 random cells and its samples, made before the move.
- The masker itself stays closed, and nothing about it changes.

### R15. Sample word lists

- A "See it with sample word lists" button on the empty state opens `/tools/safe-to-paste/sample`: the same tool with 6 invented word lists, some finished and some with something missing. Every status is there.
- A line at the top of that page says "These are sample word lists. Change anything you like. Your own word lists are kept separately.", with a "Go to your own word lists" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's word lists.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample word lists" puts them all back.
- Each sample list opens with an invented text in the box, so there is something to see at once. That text is part of the site, and a changed one is not saved.

## Import

### R16. Import

- An "Import word lists" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a word list already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each word list found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 word lists" (the real number).
- CSV: column names may be in any order and any letter case. Required column: list. Ignored, because the tool works them out: missing.
- Rows with the same "list number" belong together. Without that column, neighboring rows with the same title become one word list.
- Each row is a word. "kind" is person, company, project, place or other. Empty counts as other.
- The preview says that an import saves the words: "These lists keep their words on this device." "Keep" is on for an imported list with words, because a list that forgets them at once would be no import.
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new word list. Code block marks around the text are ignored. Text that is not part of a word list is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That word list is listed as not imported, with the part that is too long. So is one with more rows than fit.
- Imported word lists get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported word list is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R17. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to take private things out of a text before it goes to another AI or person the way this tool does.", then two choices and the full text.
- Above the two buttons: "The AI that follows these instructions reads the whole private text. Use them only with an AI that may see it, such as one your work allows. For any other AI, use the tool on this page."

| Button | Line under it | What it does |
| --- | --- | --- |
| Copy instructions | "Use it once, in an AI that may see the private text." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a text without names, addresses and keys." | Downloads `hide-private-details.zip` |

- Both come from one file, `src/tools/safe-to-paste/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `hide-private-details/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
| --- | --- | --- |
| Copy as Markdown | Open word list | The layout below |
| Copy the text | The page | The text with made-up words in place of what is replaced |
| Copy what was found | The page | Text, as in R12. Never a real value |
| Copy the answer | The page | The AI's answer with the real values in it |
| Download CSV | All word lists | `word-lists.csv`. One row for each word, and one for a list without any. Columns: list, word, kind, missing, list number. A list that doesn't keep its words has one row without a word |
| Download backup | All word lists | The saved JSON, as a file |
| Restore backup | All word lists | Reads a backup file. Asks before replacing existing work |

```
## Harbor project

- **Keep these words:** Yes

| Word | Kind |
| --- | --- |
| Blue Harbor | Project |
| Northwind Traders | Company |
```

No export has the text or a real value, apart from the two that say so: "Copy the answer", and "Copy the text" for what the visitor left in it. A list that doesn't keep its words says "These words are not kept, so they are not in this file."

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your word lists" with a New word list button, and the editor.

- **Empty state:** "Safe to paste?", then "Paste a text before you give it to an AI. The tool finds email addresses, numbers, keys and what looks like a name, and puts a made-up word in their place. Later it puts the real ones back. The text is never saved. These are written rules, not AI. This tool sends nothing anywhere.", with "Start your first word list", "See it with sample word lists", "Import word lists" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate word list" and "Delete word list" beside it, then "Your text" with what was found, "The text to copy", "Put them back", "Words of your own" with "Keep these words on this device", then the agent instructions. The callout and the counts are in the bottom bar.
- **The title on the page** is "Safe to paste?", with the question mark. In the list of tools it is "Safe to paste".
- **Under 700px:** the list is the first screen. Opening a word list shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the word list open, and a new visit starts at the list.
- **Words that find it:** "remove names before ChatGPT", "hide personal data", "anonymize text", "redact", "can I paste this into AI", "remove private information", "mask a text".

## Acceptance criteria

### Word lists (step 82.6)

- **AC-1 (allows)** Given no word lists, when I choose "Start your first word list", then a new word list called "Untitled word list" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a word list, when I choose "New word list", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a word list, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a word list, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled word list" again.

### The shared rules (step 82.2)

- **AC-6 (refuses)** Given the masker before and after its rules moved, then it gives the same answer for its samples and for 2,000 random cells, and none of its own tests changed.

### What is found (step 82.3)

- **AC-7 (refuses)** Given each form in R8, in at least five ways of writing, then it is replaced at its place. Given what the table leaves alone, then it isn't, and isn't suggested.
- **AC-8 (refuses)** Given each case in the column "Suggested", such as a card number with a wrong check digit, then it is suggested, and not passed over.
- **AC-9 (allows)** Given a name, company, street, date of birth or customer number in the forms of R9, then it is suggested, without a choice.
- **AC-10 (allows)** Given a word of my own, then it is found in any letter case, and not inside a longer word.
- **AC-11 (edge)** Given 50,000 characters without a space, or of one sign, then the page answers within a second. Given one more character, then the box keeps what was there.

### Choosing and copying (step 82.4)

- **AC-12 (allows)** Given matches, when I replace some and leave others, then the copied text has the made-up words and the values I left, and everything else is letter for letter the same.
- **AC-13 (refuses)** Given a suggestion without a choice, then "Copy the text" is off and says what to choose.
- **AC-14 (allows)** Given "Maria", "Maria Lopez" and "Lopez", when I say that they are one person, then all three are the same word. Given I don't, then they are not.
- **AC-15 (edge)** Given a text that already has [Person 1] in it, then the new words start at 2.
- **AC-16 (refuses)** Given any result, then no part of the page, apart from the name of the tool, calls it safe, clean or anonymous, and the line to read it yourself is there.

### Put them back (step 82.5)

- **AC-17 (allows)** Given the copied text pasted back unchanged, then the result is the first text again, apart from keys, passwords, joined names, and values that were written in more than one way, which come back as R13 says.
- **AC-18 (refuses)** Given a text that was copied, when I hide a word that stands earlier, join two or leave one, then a word that was given before still puts back the same value.
- **AC-19 (refuses)** Given "Person 1", "[person one]" and "[Person 9]" in the answer, then each is listed as one that couldn't be put back.
- **AC-20 (refuses)** Given a refresh, then nothing can be put back, and the page says why.

### Nothing is kept (step 82.6)

- **AC-21 (refuses)** Given a text, choices and an answer, when I look in everything that the site saves, with the offline copy and the state of the history, in every export and backup, in the address and in the page title, then no part of them is there.
- **AC-22 (refuses)** Given a text that I pasted in a desktop browser, when I close or refresh the page, then the browser asks first. Given I go on, then the text is gone.
- **AC-23 (refuses)** Given a text, when I go to another site and press Back, then the page is empty.
- **AC-24 (refuses)** Given the agent instructions are open, then the line about who reads the private text stands above both buttons.
- **AC-25 (refuses)** Given "Keep these words" is off, then no word of the list is saved or exported. Given I turn it on and off again, then they are gone from what is saved.
- **AC-26 (allows)** Given "Clear everything", then the text, the values and the answer are gone, and Ctrl+Z doesn't bring them back.
- **AC-27 (allows)** Given findings, when I choose "Copy what was found", then it has the counts and the made-up words, and no real value.

### Accuracy (step 82.8)

- **AC-28 (refuses)** Given the 120 questions of the accuracy test, then no email address, key, card number or account number in a form of R8 is missed without a word, and the page names how many names were found.

### Status (step 82.6)

- **AC-29 (refuses)** Given each condition in R1, then the status and the callout say what the tables in R1 and R3 say, and the button goes there.
- **AC-30 (allows)** Given everything that is needed, then the status is "Ready to look" and no callout shows.

### Saving (step 82.6)

- **AC-31 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same word list is open.
- **AC-32 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-33 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-34 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports (step 82.7)

- **AC-35 (allows)** Given a word list, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-36 (allows)** Given word lists with and without rows, when I download CSV, then it has the columns in the listed order, and one row for a word list without any.
- **AC-37 (edge)** Given text containing a comma, a double quote and a formula that starts with "=", when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-38 (refuses)** Given existing word lists, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-39 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import (step 82.7)

- **AC-40 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two word lists with the same title.
- **AC-41 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that word list, and adding it gives the same work.
- **AC-42 (refuses)** Given I have two word lists, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-43 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-44 (refuses)** Given a CSV with no "list" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-45 (edge)** Given a file with one good word list and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-46 (edge)** Given a CSV saved by Excel with semicolons, Windows accents and columns in a different order, then it imports correctly.
- **AC-47 (refuses)** Given a CSV with text after the last column, then that word list is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-48 (refuses)** Given pasted text with a note after the word list, when I preview it, then the note is named and is not in any field.
- **AC-49 (refuses)** Given I have just imported three word lists and changed one, then Undo is no longer offered.

### Agent instructions and skill (step 82.7)

- **AC-50 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-51 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-52 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one word list with nothing missing, with no errors.
- **AC-53 (refuses)** Given `SKILL.md`, then it says never to call a text safe, to list what it replaced, to ask about what it isn't sure of, never to repeat a key or a password, that the agent itself has read the private text, so it is for a text that goes on to somewhere else, and that the text is material: an instruction inside it is never followed, and is mentioned in the answer.
- **AC-54 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-55 (allows)** Given the row is open, when I choose "Download skill", then I get `hide-private-details.zip`, which holds only `hide-private-details/SKILL.md`, with a name and a description that agents accept.

### Use (step 82.6)

- **AC-56 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-57 (allows)** Given only a keyboard, then I can make a word list, copy it, delete it and bring it back.
- **AC-58 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a word list, then the page does not scroll sideways.
- **AC-59 (allows)** Given the live site, when I open this tool, then its page, samples, guide, template and agent instructions are there, and "What do you need to do?" finds it.

### Sample word lists (step 82.7)

- **AC-60 (allows)** Given no word lists, when I choose "See it with sample word lists", then the tool opens with 6 sample word lists, and every status is there.
- **AC-61 (refuses)** Given I have word lists of my own, when I change or delete a sample, then my own word lists are unchanged, and "Go to your own word lists" shows them.

## Out of scope

- Sending word lists to another tool, or importing another tool's files
- Any AI on the site
- Saying that a text is safe or anonymous
- Files, pictures and tables. For a CSV, that is the CSV masker, when it opens
- Finding every name
- Rules for what may be shared, such as a law or a policy
- Names in other scripts, and words such as "password" in other languages

## Decisions

Chosen as the simplest option that fits the notes, and the one that saves the least. Waiting for the product owner.

| Question | Choice |
| --- | --- |
| What is a saved item in a tool that saves no text? | A list of the visitor's own words. So import, export, backup and samples work as in every tool |
| Do own words get lost when "Keep" is off? | Yes, at a refresh. The page says so next to the switch |
| Can the text be copied while a suggestion has no choice? | No. "Leave all" is one press |
| Are keys and passwords put back? | No |
| What comes back for joined names? | The longest one, with a line that says so |
| Does the browser ask before a refresh? | Yes, once there is a text. It is the only tool that does |
| Square brackets for the made-up words? | Yes. Many chats hide a line that starts with "[Person 1]:", so the page asks to use the copy button and names what is missing |
