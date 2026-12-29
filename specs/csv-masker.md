# Spec: CSV masker

Tool id: `csv-masker`
Status: Draft, not approved

Written while the product owner was away. What was decided without them is under "Decisions to confirm".

## Purpose

Makes a masked copy of a CSV file, to share with someone who doesn't need to know who is in it. Names, emails and IDs become made-up values, such as "Person 1", the same way each time they appear. The tool's point of view: every column needs a decision by a person, and a masked file is never "anonymous". So it never says that word about a copy, and it shows how many rows can still point to one person.

This tool can hurt people when it is wrong. So its safety rules can't be skipped: no copy without a choice for every column, none before the check, and none while something it found has no answer. A whole email address, phone number or card number in another column always stops it.

## What the visitor can do

1. Create, rename, duplicate and delete masking plans.
2. Open a CSV file, and see which columns look like names, emails, phone numbers, addresses, IDs, card numbers or birth dates.
3. Choose for every column: keep, mask, remove, or make less exact.
4. See each place where a kept column may still show something that is hidden, with its row. Remove the column, or say that it's a coincidence.
5. See how many rows are the only one with their mix of the kept columns.
6. Download the masked copy, and copy a note that says what was done.
7. Download the list that links the real and the made-up values, apart and with a warning.
8. Use the same plan again for the next file.
9. See at a glance which masking plans are ready and what each unready one is missing.
10. Export one masking plan or all of them.
11. Import masking plans from a CSV file or pasted text.
12. Copy instructions, or download a skill, that lets their own AI agent do the work the same way.

## Data

Saved under the key `aw:csv-masker:v1`.

```
{
  "plans": [
    {
      "id": "string, unique",
      "title": "string, up to 80 characters",
      "file": "string, up to 60 characters",
      "unique": "string, up to 9 characters",
      "whyUnique": "string, up to 200 characters",
      "settings": "string, up to 20 characters",
      "columns": [
        {
          "id": "string, unique within the plan",
          "name": "string, up to 200 characters",
          "use": "empty, keep, mask, remove, year, month, tens, hundreds, thousands or start",
          "word": "string, up to 40 characters",
          "why": "string, up to 200 characters",
          "found": "empty, name, email, phone, address, id, card, birth or text",
          "alone": "string, up to 9 characters",
          "hidden": "string, up to 9 characters",
          "unread": "string, up to 9 characters"
        }
      ],
      "updatedAt": "ISO date and time"
    }
  ],
  "selectedId": "string or null"
}
```

Never saved, and never in a message, an export, the backup or the note: a value from a row, the name of the file, the made-up values and which real value they stand for. The name of a file can be the name of a person. "file" only holds "1,204 rows, 8 columns." The headings are saved, but only after the visitor has said that the first row holds headings (R8). "settings" is a short code of the choices, so that the page knows when the check is out of date.

## Rules

### R1. Status of a masking plan

Worked out in this order. The first rule that matches wins.

| Order | Condition | Status shown |
|---|---|---|
| 1 | There are no columns | "Open a file" |
| 2 | A column has no name | "Name every column" |
| 3 | A name is there twice. Letter case counts, spaces around it don't | "Remove a duplicate column" |
| 4 | A column has no choice | "Choose for every column" |
| 5 | A column looks private, its choice still shows too much of it (R10), and there is no reason under "Why it can stay" | "Look at a column" |
| 6 | There is something under "File", and the check was not done or is out of date (R12) | "Check the copy" |
| 7 | A column that isn't removed has matches without an answer, in its rows or its heading (R12a) | "Look at the matches" |
| 8 | Some rows are the only one with their mix, and there is no reason under "Why these rows can be shared" | "Look at the rows that stand out" |
| 9 | Otherwise | "Ready" |

Text that is only spaces counts as empty.

Within a status, the first column with the problem counts. A plan without a file, such as one from an agent, can be Ready. A copy still needs the file and the check.

### R2. Title

New masking plans are added at the top of the list, titled "Untitled plan". A title can't be empty: clearing it gives "Untitled plan" again. A duplicate is titled "Copy of [title]", cut at 80 characters, and goes at the top of the list.

### R3. The callout

The editor shows one callout, in the bottom bar, naming the single most important thing missing, in the order of R1, with a button that adds it or goes to it. When the masking plan is Ready the callout is not shown.

| Status | Message | Button |
|---|---|---|
| Open a file | Which file do you want to share? Open it here. It stays on this device, and its rows are never saved. | Open a CSV file |
| Name every column | Column 3 has no name. Fill in its heading, or delete it. | Go to column 3 |
| Remove a duplicate column | Column 4, "city", is the same as column 2. Delete one of them. | Go to column 4 |
| Choose for every column | 3 columns still need a choice. The first is "city". Would it help someone find out who a row is about? If so, mask it, remove it or make it less exact. | Go to column 2 |
|  | 1 column still needs a choice: "city". Would it help someone find out who a row is about? If so, mask it, remove it or make it less exact. | Go to column 2 |
| Look at a column | "email" looks like it holds email addresses. Mask it, remove it, or say why it can stay. | Go to column 1 |
| Check the copy | Every column has a choice. Now check what the copy still gives away. | Check the copy |
| Look at the matches | In "notes", 14 rows may still show something that you hide. Look at each match. Then mask or remove "notes", or say that it's a coincidence. | Look at the matches |
|  | In "notes", 1 row may still show something that you hide. Look at each match. Then mask or remove "notes", or say that it's a coincidence. | Look at the matches |
|  | The heading "okonkwo_score" may show something that you hide. Look at the match. Then remove the column, or say that it's a coincidence. | Look at the matches |
| Look at the rows that stand out | 312 rows have a mix of kept values that no other row has. Someone who knows a few facts could find a person that way. Make a column less exact, or say why these rows can be shared. | Go to "Why these rows can be shared" |
|  | 1 row has a mix of kept values that no other row has. Someone who knows a few facts could find a person that way. Make a column less exact, or say why this row can be shared. | Go to "Why these rows can be shared" |

### R4. Counts

The bottom bar shows, for the open masking plan: the number of columns ("8 columns"), how many have no choice ("2 without a choice"), and how many rows stand out ("312 stand out"). One column is written as "1 column", and one row as "1 stands out". Without a check, or with a count that isn't a whole number, the last is 0. A count of zero is still shown.

### R5. Deleting

Deleting takes effect at once and shows "Deleted. Undo" for 8 seconds. Undo puts it back in the same position.

Only the last delete can be undone. A double click counts once. The 8 seconds wait while the pointer or keyboard focus is on the message. While it shows, Ctrl+Z (Cmd+Z on a Mac) does the same as Undo, except in a text field, where it undoes typing.

### R6. Saving

Every change is saved within half a second. If saving fails, the tool says so in plain words and keeps the work on screen.

- If another tab changes the work, this tab stops saving and says so. The visitor chooses to load the newer work or keep what is here.
- If the saved work cannot be read, nothing is saved over it until the visitor chooses "Start again". The old file can be downloaded first.

### R7. The parts of a plan

"The file" has the file (R8) and what the tool noticed (R9).

"The columns" is a table with:

- "Column": the heading in the file.
- "What to do with it": one of these. A new one has none, and shows "Choose".

| Choice | What the copy has |
|---|---|
| Keep | The value as it is |
| Mask | A made-up value, such as "Person 1" (R11) |
| Remove | Not in the copy, and neither is its heading |
| Only the year | "2027" for a date |
| Only the year and month | "2027-05" for a date |
| Round down to 10s | "30" for 34 |
| Round down to 100s | "1200" for 1,234 |
| Round down to 1,000s | "1000" for 1,234 |
| Only the first 3 characters | "101" for a ZIP code of 10115 |

- "Made-up name": optional, the word for the made-up values. "Client" gives "Client 1". When it is empty, the prompt shows which word is used.
- "Why it can stay": optional.

"Before you share it" has "Why these rows can be shared", optional.

In a callout, a name is cut at 60 characters, with "..." behind it.

### R8. Opening the file

"The file" has a button, "Open a CSV file".

- Any CSV file of up to 10 MB and 100,000 rows, read on the device, a bit at a time, with a "Stop" button. The messages for a file that can't be used are those of the category cleaner.
- Then, before anything is saved, the page shows the first row and asks: "Are these the column headings? If this row holds someone's details, choose "No". Otherwise those details are saved as headings." The buttons are "Yes, these are headings" and "No, there are no headings". With "No" the columns are called "Column 1", "Column 2" and so on, and the row is a row like the others.
- When a cell in that row looks like an email address, a phone number, a date, or a number, the page adds: "This row looks like data, not headings."
- Then "The columns" gets every heading that isn't there yet, at the end, without a choice. What was chosen for the columns that are there stays. A column without a heading is called "Column 3". A second one with the same heading gets " (2)" behind it. Headings are cut at 200 characters.
- The file part says "1,204 rows, 8 columns." One is written as "1 row" and "1 column". The button changes to "Open another file". Only that line is saved, never the name of the file.
- Opening a file takes away the check and the reason under "Why these rows can be shared". A reason under "Why it can stay" goes when the tool now sees something else in that column.
- A plan holds 100 columns. If they don't fit, nothing changes, and it says: "Together, this plan and this file have more than 100 columns. First delete the columns in the plan that aren't in the file."
- The rows are kept only while the page is open, for the plan they were opened in. After a refresh, the part says: "The rows of your file are never saved. Open it again to make a copy."
- Under the button it says: "Your file is read on this device. Its rows and its name are never saved."

### R9. What looks private

For each column the tool says what it looks like. A column with only yes and no looks like nothing. Otherwise the first of these that fits:

| Looks like | When |
|---|---|
| email addresses | A cell has an email address in it, also in the middle of a text. Or the heading says so |
| card numbers | At least half of the filled cells are 13 to 19 digits, with or without spaces or dashes, that pass the check digit of cards, also with an expiry date behind them. Or the heading says so |
| phone numbers | A cell has a phone number in it: 9 to 15 digits with a "+" in front or with spaces, periods, dashes or brackets between them, that isn't a date, a card number or an ID. When the heading says that they are IDs, at least half of the filled cells. Or the heading says so, such as "mobile" or "contact no". Or the column is one side of a call log, as said below |
| IDs | A cell has a Social Security number (3, 2 and 4 digits with dashes) or an IP address in it. Or the heading says so, such as "member_id", "account" or "passport" |
| birth dates | The heading says so, such as "dob", "D of B" or "birthday", also in the larger European languages. "Country of birth" and "Birth name" don't, unless more than half of the filled cells are dates |
| addresses | The heading says so, such as "street", "zip" or "latitude". Or at least 3 in 10 filled cells are a number and a street. "Shipping address name" and "Location manager" are names |
| names | The heading says so, such as "last name", "patient", "payee", "next of kin" or "manager", and not such as "product name" or "file name". When more than half of the filled cells are whole numbers, it looks like IDs. Or at least 3 in 10 filled cells start with a common first name |
| text that people typed | The heading says so, such as "notes" or "comment". Or at least 1 in 10 filled cells has six words or more, without counting numbers. When the heading says so, fewer than 1 in 10 have six words, and more than half of the filled cells are dates, yes or no, or numbers that are short or have decimals, it looks like nothing, such as "Reply count" |
| IDs | Every filled cell is different, there are at least 20, and they aren't dates or numbers with decimals |

A column with a heading that says nothing, where at least 1 in 10 filled cells has six words or more, is text that people typed, also with an email address, a phone number or an ID in it. When a heading has a word for people and one for text, the end counts: "Patient notes" is text, and "Comment author" and "Contact details" are names. "Comments from customer" is text too.

"From" and "To", also with "call" in front or "number", "no" or "nr" behind, say nothing by themselves. Phone numbers written as plain digits count there when no filled cell has letters in it, except a word such as "Anonymous", "Voicemail" or "N/A", and more than half of the numbers with 8 digits or more are phone numbers. That is 10 to 15 digits. Not a date with a time and a year of four digits, the same digit all the way, or a number that starts with 1, unless it has 11 digits, because it can be a time in seconds.

A heading is read as words: "customerEmail", "customer_email" and "Customer email" are the same. Accents don't matter.

"What we noticed" lists them, without any value: "email looks like it holds email addresses." Behind text that people typed it says: "It can have names in it that nobody expects." Under the list: "This list can miss some. Look at every column yourself." Without any: "Nothing looks private, but this check can miss things. Look at every column yourself."

"Use the suggestions" gives each of these columns without a choice "Mask", a birth date "Only the year" and text that people typed "Remove". Undo takes it back whole. The other columns never get a choice from the tool.

### R10. Choices that still show too much

For a column that looks private, "Mask" and "Remove" are always fine. So is "Only the year" for birth dates, and "Only the first 3 characters" for addresses. Any other choice needs a reason under "Why it can stay", because the tool can be wrong about what a column is.

### R11. Masking

- A made-up value is a word and a number: "Person 1", "Person 2". The numbers follow the order in which the values first appear in the file. They are never worked out from the real value.
- The word is the one under "Made-up name". When that is empty: Person, Email, Card, Phone, ID, Date, Address or Text for what the column looks like, and otherwise the heading, cut at 40 characters.
- The same value gets the same made-up value each time. Letter case and spaces around or between words don't count.
- Two masked columns with the same word share their made-up values. So the person under "sender" is the same "Person 4" under "receiver".
- An empty cell stays empty.
- "Only the year" and "Only the year and month" read the dates that the CSV inspector reads, with a year of four digits. For 3/4/2027, the other dates in the column tell whether the month comes first. When they don't, the month isn't known. Rounding reads the numbers that the CSV inspector reads, of up to 15 digits, without the sign for money or percent, and always rounds down.
- A value that can't be read that way, and one of 3 characters or fewer with "Only the first 3 characters", is never shown. The copy has "(hidden)" there, and the page counts them: "In birth_date, 12 values couldn't be read, so the copy says "(hidden)" instead."

### R12. The check

"Check the copy" is a button under "What we noticed". It works a bit at a time, and says "Checking" with a "Stop" button. Without a file open it says "Open the file first." With a column without a choice it says "Choose what to do with every column first."

Every column in the file has to be in the plan. If not, it stops and says: ""email" is in the file and not in this plan. Open the file again to add it." If no column is left, it says: "Every column is removed, so there is nothing to copy." A column in the plan that isn't in the file is skipped, and the page says: "Not in this file: town."

Then these are counted and saved:

1. For each column that is not masked or removed, also a less exact one: how many rows have a match without an answer (R12a).
2. How many rows are the only one with their mix of values, in all columns that are kept or less exact, as they are in the copy. Masked columns don't count for this.
3. For each of those columns: how many rows have a value that no other row has.
4. For each column with a less exact choice: how many values could not be read.

"What the copy still gives away" shows them, before any download:

- "312 of 1,204 rows have a mix of values that no other row has: city, birth_year, job."  Without any: "No row stands out. Every mix of kept values appears at least twice."
- For each column with some: "job: 14 rows have a value that no other row has." One row is written as "1 row has a value that no other row has."
- The lines about values that could not be read, and about columns that aren't in the file.
- "This copy is masked, but it can still point to a person when someone combines it with what they already know."

A heading with a whole hidden value in it would be in the copy, and so would a made-up name with a whole hidden value, a word of a hidden name or a username in it. Then the check stops and says: "The heading "Ann Lee" has a value in it that you hide. Remove that column, or change its heading in the file and open it again." or "The made-up name for "customer" is also a value that you hide. Choose another word." With a whole hidden value, a part of a name or a username in the title or in a reason there is no note. The page says which one, and it is only on the page: "The name of this plan has "Okonkwo" in it. That is something you hide, or part of it. Give the plan another name." or "The reason for "city" has "Okonkwo" in it. That is something you hide, or part of it. Write it without that word." For the rows that stand out it starts with "The reason for the rows that stand out". A short or common word doesn't count there. An answer to a match changes nothing there.

Under the list, and again with the copy before the download, it says "This check can miss:", with this list, and then "Read the copy before you share it. If it's about health, money or children, ask the person who handles privacy first."

- Nicknames, initials, and names that are cut off or spelled in another way
- Some usernames, such as "rgarcial" for Raj Garcialopez, or one of 3 letters in a sentence
- Names inside longer words, such as "Priyas-iPhone" for Priya, and names written without spaces
- Numbers of fewer than 5 digits, such as an extension, and numbers inside longer numbers
- Part of a number that you hide, such as its first digits or its last 6
- The last digits of a number in a sentence, unless a word such as "ending" comes before them
- A name next to a number or other text, in a column that doesn't look like names
- Parts of an address, such as a street or a name, and an address with other abbreviations
- Part of a birth date, and birth dates saved as a plain number or with the month in another language
- Dates, unless the heading says that they're birth dates
- Part of a hidden email address, such as the website after the "@"
- Garbled text, and text that is coded or scrambled
- Last names that are also a word for who someone is, such as "Parent" or "Driver"
- People who are named only in notes and other typed text
- The exact values of a column that you only make less exact
- Anyone who isn't in a column you hide

When a choice or the file changes while it checks, nothing is counted, and it says: "Something changed during the check. Check it again."

The check is out of date when a name, a choice or a made-up name of a column has changed. A reason changes nothing in it.

### R12a. The matches

A match is something in a kept or less exact column that shows, or may show, what the copy hides. What the copy hides is every value of a column with "Mask", and of a column that looks private and has another choice than "Keep".

**What counts as the same.** Letter case, accents, letters such as "ø" and "ł", other digits, wide letters, letters that nobody can see and what stands between words don't matter.

| Kind | What is found | What is left alone |
|---|---|---|
| Whole value | The whole cell, or whole words in it, when it has a letter and at least 3 characters, or at least 5 digits. "555-010-1234" is also "(555) 010-1234", "Ann Lee" is also "Lee, Ann", and "123456789-old" has the whole value in it | "yes", "unknown", "unassigned", "TBD", and dates that aren't birth dates |
| Birth date | In another order, with two digits for the year, as six digits, or with the month as an English word | A month and a year alone |
| Short or common word | A part of a name of 2 or 3 letters, such as "Bo" and "Lee", or one that is also an everyday word, such as "Will", "May", "Mark" and "Price" | One letter |
| Part of a name | Any other word of a name, by itself, as a whole word. "Okonkwo" and "Mary" of "Mary Okonkwo", and each half of "Garcia-Lopez". "O'Brien" is one word, also written "OBrien". "Okonkwo's" has "Okonkwo" in it | A part of a longer word, such as "Maryland". Titles, such as "Dr." and "Jr.". Words that link names, such as "de", "van" and "bin". A first name such as "Bin" still counts in a username, such as "bzhang" of Bin Zhang |
| Username | Made from two parts of one name: the first letter of one and the whole other one, in both orders. "mokonkwo", "m.okonkwo", "m_okonkwo", "okonkwom" and "okonkwo.m". Of a name with a dash, also both first letters, such as "jlmoreau" of Jean-Luc Moreau. Also with the first letter of a middle name in between, and with a number behind it or a year in front, "25okonkwom". A name with a number behind it, "okonkwo7" or "maryokonkwo84". When that number is a hidden one or a hidden birth date, both are a match of their own. And the part of a hidden email address before the "@", from 3 characters on. One word of 2 to 4 letters there, such as "anna", or an everyday word, is a word of a name. Two last names count as one too, so "jgarcialopez" is from "José García López". A username of 3 letters, such as "jwu", or a name of 2 or 3 letters with a number behind it, such as "wei97", is only found as a whole cell. All others made from a name have at least 4 letters | Shared mailboxes, such as "info", "sales" and "support". A longer word that only starts the same, such as "mokonkwoski" |
| Last 4 digits | The last 4 digits of a hidden phone number, card number, or ID that ends with 5 digits or more, also with something behind it, such as "4539 1104 3090 9134 12/27". Spaces, periods and dashes between them don't count, so "123-45-6789" ends with 9 digits. Also those of a number that the file already cut, such as "**** 7014" or "Visa 7014", and of a column with only the last 4 digits, such as "Card Last4" and "SSN4". A hidden ID of 4 digits is found as a whole cell in such a column too. In a column with mostly 4-digit values, and in any text behind "ending in", "ends in", "last 4", "last four", "last4", the word card or the name of a kind of card, as in "VISA6789" and "Card no 6789", or marks such as "****" and "xxxx". A column has mostly 4-digit values when at least half of its filled cells are exactly 4 digits, also as "****6789", "x6789" or "ending in 6789". In such a column a shorter number is read with zeros in front, so "42" is also "0042" | The same digits anywhere else, and in a column with "Only the year" or with rounded amounts. In a column with mostly 4-digit values a cell may also have a word or brackets around the digits: "Visa 6789", "(6789)" |
| Phone number without its area code | The last 7 or 8 digits of a hidden phone number of 9 digits or more: "555-0142" of "(212) 555-0142". Also when they are written as a date, such as "2027-05-03" for "+45 20 27 05 03" | The same digits at the end of somebody else's number, such as "305 555 0142" |
| Last digits of a long number | At least the last 8 digits of a hidden ID, by themselves or stuck to letters: "31926819" of "GB29NWBK60161331926819" | Fewer digits, and 8 digits that look like a date |
| Number with text around it | A hidden number of 5 digits or more, stuck to letters on one side or both: "id123456789", "ref123456789x". A hidden ID is also each group of 6 digits or more in it, such as "884213009" of "XYZ-884213009-01", unless it looks like a date | The same digits inside a longer number |

- **Which names.** The values of a hidden column that looks like names, or whose heading says so. One email address, phone number or ID in it changes nothing about that. The same goes for a heading that says birth dates, phone numbers, card numbers or IDs. When the same number is written as a phone number in one row and not in another, it's a phone number. Also the values of two to four words with only letters in a masked column that looks like nothing, also with only an initial or a title, as in "MR J THORNBURY". When there's a number in the cell, as in "28A Mary Okonkwo" and "Mary Okonkwo, 12 Elm Street", these words need capital letters, and a part with a word such as "street" or "room" doesn't count. Words such as "born" are left out. The same goes for a name next to a birth date, and for one in front of an address, before a comma and a number. Also the values of two to four words in a hidden column of email addresses. And the name in a hidden email address, such as "mary.okonkwo@example.com", also with a space in it: "Ada Whitlock" of "adawhitlock@example.com". A hidden username, such as "jane_whitcombe84", is read the same way. So is any value like that, with "_", "-" or "." between its words, in a masked column that looks like nothing. Of an address such as "m.okonkwo@example.com", each word of 4 letters or more is part of a name, when all of them have only letters.
- **How other systems write them.** "CORP\jwhitcombe" is the login "jwhitcombe". "WHITCOMBE^JANE^M" and "Whitcombe; Jane" are read as "Whitcombe, Jane". In a column that looks like IDs, each of more logins or IDs in one cell counts, as in "jwhitcombe;bpatel", from 4 characters on.
- **Web addresses.** In a hidden web address, the words behind the site's name are read as names in a column of names, and the last part counts as a value: "jwhitcombe" of "https://example.com/in/jwhitcombe".
- **A login next to a name.** In a column with names, a word of 4 characters or more with letters and digits counts as an ID, such as "tdrum4" in "Tessa Drummond (tdrum4)". An extension such as "x204" doesn't, and neither does a date such as "12-May-2027".
- **A name in more columns.** "first_name" and "last_name" are put together for each row, to work out the whole name and the usernames. That also happens when only one of the two is hidden, and then the kept part is not looked for by itself. Columns belong together when their headings say first, middle or last name (also given name, preferred name, surname, fname, lname, and the words for them in the larger European languages) and the other words in the headings are the same, such as "patient_first" and "patient_last". When nothing else goes with either, one of the two may have no other words: "Member first name" and "Last name". Words such as "legal", "new" and "birth" don't count there. "Name" goes with "Surname". A name at birth, or a maiden name, is a last name.
- **Everyday words** are a fixed list in the tool's folder. It has the months, names that are also English words, such as Will, Mark, Grace, Rose, Hope, Young, Brown, King and Price, and names that are also large cities, such as Austin and Paris.
- **What is a whole email address, phone number or card number.** The value itself decides, not the column. With an "@" between two words, it's an email address, and with "+shop" in it, it's the same one. Where phone numbers have 8 digits, such as in Denmark, Norway and Singapore, "+45 12 34 56 71" is also "12345671". An extension can be stuck to a phone number, as in "212-555-0142x204", also in a column of IDs. In a link, "%40" is an "@" and "%2B" is a "+". 13 to 19 digits that pass the check digit of cards are a card number, and so are 13 digits or more in a column of card numbers. A phone number is what R9 calls one, in the hidden cell or in the text where it was found, or 7 digits or more in a column of phone numbers. An extension may be stuck to it, as in "555-010-1234x22".
- **Several values in a cell** are looked for one by one: "4823917 - Ann Lee", "Ann Lee (Bo Yang)", "Home: 555-010-1234, Work: 555-010-9999". One word behind a label, a dash or a comma, or in brackets, is looked for too: "mum: Sunita, dad: Vikram", "Rabinowitz (Dov)", "Garcia Lopez, Maria". Words that say who someone is or that nobody is there, such as "manager", "mother", "family", "desk" and "previous", are never part of a name. They are a fixed list in the tool's folder.
- **Names next to numbers.** A phone number, ID or card number in the same cell as a name doesn't hide the name, and the other way round: "Raj Patel 212-555-0143", "Priya Raman 4823917". "Ann and Raj Patel" are two people with one last name.
- **Text that people typed** can't be told from names. For such a column that is masked or removed the page says: "People typed the text in "comments". Names in it weren't looked for in the other columns." That goes for a column whose heading says so as well, when it looks like something else because of an email address or a phone number in it, and for one where at least a tenth of the cells have 6 words or more. Email addresses, phone numbers, card numbers and numbers of 6 digits or more in it are looked for. Dates aren't.
- **Other spellings of a name:** "Mueller" for "Müller", "Soeren" for "Søren", "O Brien" for "O'Brien", "Mac Donald" for "MacDonald" and "vanderberg" for "van der Berg".
- **Other spellings** are the same value: "Street" and "St", with or without a title or a middle initial, zeros in front, a phone number with or without its country code, the digits of an ID without its letters, when there are at least 5, and a number that a program saved with ".0" behind it.
- When something fits more kinds, a whole email address, phone number or card number counts first, because it can't be called a coincidence. Then the longest text that was found counts, so "m.okonkwo" is a username and not "Okonkwo". For the same text it is the first that fits: whole value, birth date, short or common word, part of a name, username, last 4 digits, number with text around it, last digits of a long number. A single word in a column of names, such as "Mary" under "first_name", is never a whole value. It is part of a name, or a short or common word.
- The headings of columns that are not removed are looked at too, for short or common words, parts of names, usernames, and last 4 digits behind words such as "ending". That goes for masked columns as well. "okonkwoScore" is read as two words. A heading counts as one row. So in a kept column, the callout and the line say "1 row" for a heading alone, and "The matches" says that it is the heading. A heading with a whole hidden value, or a hidden number with text around it, stops the check, as R12 says.

"The matches" stands under "What the copy still gives away" when the check found any. It is grouped by column, in the order of the plan, and each different match is there once in its column:

- What was found, in quotation marks, and what it is:
  - "It's a whole email address that you hide." Or "card number", "ID", "name", "address" or "value". For a phone number: "It's a whole phone number that you hide, or a number written like one."
  - "It's a birth date that you hide."
  - "It's part of a name that you hide."
  - "It could be a name that you hide. It's also a short or common word."
  - "It looks like a username from a name or an email address that you hide."
  - "It's the last 4 digits of a number that you hide."
  - "It's the end of a number that you hide."
  - "It's a phone number that you hide, without its area code."
  - "It's a number that you hide, with something around it."
- The rows it is in: "Row 12", or "Rows 12, 40 and 77". The first 10 rows show, with a "Show all 1,204 rows" button. The numbers are those that a spreadsheet shows, so the row under the headings is 2. Empty rows count too. In a file without headings, the first row is 1. A heading is "The heading", or "The heading, and rows 4 and 9".
- The text around it in the first of those rows, with at most 120 characters.
- "In row 12, the value you hide is in the same row. So it's probably no coincidence." The same for "In rows 12 and 40". These come first within a column, because there it is hardly ever chance.
- "It's a coincidence", which answers it. Then it says "You said it's a coincidence." with a "Change this answer" button. It stays in its place.

For each column:

- "Remove this column" gives the column the choice "Remove". The check is then out of date, as after any other choice.
- "Answer 212 at once" shows when there are at least 2 open matches that can be answered, aren't a whole value other than a birth date and aren't in the same row as the hidden value. It asks first: "Did you read them? This calls 212 matches in "city" a coincidence. 192 of them aren't on the page yet. 3 of them are birth dates. Other whole values need an answer of their own, and so do matches in the same row as the value you hide." with "Yes, call these a coincidence" and "Cancel".
- The first 20 matches show, with a "Show 20 more" button.

**What can't be a coincidence.** A whole email address, phone number or card number has no "It's a coincidence" button, and says: "This is never a coincidence. Mask or remove this column." That goes for a phone or card number with text around it as well. 

While one match has no answer, there is no copy, no note and no list of real values.

The matches and the answers are only on the page, never saved, exported, in the backup, or in the callout or a confirmation. After a refresh, when some were still open, the section says: "The matches are never saved. Open the file again and check the copy to see them." An answer still counts after the next check of the same file, as long as the match is of the same kind, has the same rows, and the same of them are in the same row as the hidden value. It never counts for something that can't be a coincidence. After another file it is gone.

"What the copy still gives away" has a line for each column with an open match: "notes: 14 rows may still show something that you hide." With one: "notes: 1 row may still show something that you hide." For the heading of a masked column: "The heading "okonkwo_score" may show something that you hide." When there are answers on this page: "You called 3 matches a coincidence." or "You called 1 match a coincidence."

A column that is removed and looks like nothing isn't looked for in the others, because it can have the same everyday words as they do. The page says so, with one line for all of them: ""payee" is removed and wasn't looked for in the other columns. If it has names or numbers in it, choose "Mask" and check the copy. Then you can remove it." For more: ""payee" and "owner" are removed and weren't looked for in the other columns. If one has names or numbers in it, choose "Mask" and check the copy. Then you can remove it."

### R13. The copy

While the file is open and the status is Ready, "The masked copy" shows the first 5 rows of the copy as a table, and "Download the masked copy". It gives "masked.csv" with all rows, in their order. It protects against formulas, the way the other CSV files do. Otherwise it says what comes first: "Open the file again to make the copy.", "Press "Check the copy" once more to make the copy." when the plan is Ready from a check on another page, or "You can download the copy here when the plan is ready. The next step is at the top of the page. The buttons there save only your plan."

"Copy the note" copies a text to send along, as Markdown, and "Copy as plain text" without marks:

1. The title.
2. "This file is masked. That's not the same as anonymous. Someone who already knows a few facts could still work out who a row is about. Please don't try to find out who is in it."
3. "What was done", with a point for each column: "email: made-up values, such as Email 1", "city: kept", "birth_date: only the year", "phone: removed". With a reason: "Our reason: ..." A column that isn't in the file is left out. One with a hidden value, a word of a hidden name or a username in its heading isn't named, unless it was called a coincidence: "1 more column: removed".
4. "Good to know": the lines about rows that stand out, with the reason.

That is the only place where the word "anonymous" is used about a copy. The note shows as soon as the status is Ready. For a plan with something under "File" it needs the check of this page too, because only that knows which values may not be in it. Until then it says: "The note comes with the copy."

### R14. The list of real values

Under the copy is "The list of real values". It says: "This list says which made-up value stands for which real one. Anyone who has it can undo the masking. Don't send it, and keep it apart from the copy. It is not saved here."

"Download this list" opens a second question: "Download a file with real names and other private values in it?", with "Download the real values" and "Cancel". The file is "real-values-do-not-share.csv" with "made-up value" and "real value". It protects against formulas.

It is only there while the copy can be downloaded, and when a column is masked.

### R15. Adding several at once

Under the table, "Add several at once" opens a box that takes a list or cells copied from a spreadsheet, one row on a line, in the order of the columns. Marks in front, such as "-" or "1.", are taken off. A first line with only the headings of the columns, at least two, is left out, and the message says so. All rows are added, or none. The message names the first line with a problem. Undo takes them away again.

### R16. Sample masking plans

- A "See it with sample masking plans" button on the empty state opens `/tools/csv-masker/sample`: the same tool with 15 invented masking plans, some ready and some with something missing.
- A line at the top of that page says "These are sample masking plans. Change anything you like. Your own masking plans are kept separately.", with a "Go to your own masking plans" button.
- The samples are saved under a key of their own. Nothing done there changes the visitor's masking plans.
- Changes to the samples are kept after a refresh. If every sample is deleted, "Bring back the sample masking plans" puts them all back.

## Import

### R17. Import

- An "Import masking plans" button sits in the menu above the items and on the empty state.
- It takes a CSV file with the columns from "Download CSV", or pasted text in the "Copy as Markdown" layout. It does not take another tool's files.
- Import only ever adds. It never changes or replaces a masking plan already there. "Restore backup" stays separate, because it replaces everything.
- A preview comes first: each masking plan found, its status, and anything that cannot be imported with the reason. Nothing is saved until the visitor presses "Add 3 masking plans" (the real number).
- CSV: column names may be in any order and any letter case. Required column: plan. Ignored, because the tool works them out: missing.
- Rows with the same "masking plan number" belong together. Without that column, neighboring rows with the same title become one masking plan.
- "what to do with it" is one of the words in R7, in any letter case, or also keep, mask, remove, year, month, tens, hundreds, thousands or start. Empty is not chosen yet.
- "looks like" is Names, Email addresses, Phone numbers, Addresses, IDs, Card numbers, Birth dates or Text that people typed, or also name, email, phone, address, id, card, birth or text. Empty is nothing noticed.
- The parts of the plan are on each row of it in the CSV. They can't differ from row to row.
- This is for plans from this tool, not for the file to mask. The box says so, and points to "Open a CSV file".
- Text a spreadsheet could run as a formula, or would change, has an apostrophe in front in the CSV. Import takes it off again, and keeps one the visitor typed.
- Pasted text: a heading starts a new masking plan. Code block marks around the text are ignored. Text that is not part of a masking plan is named, and never put in a field.
- Text over the length limits in "Data" is never cut without saying so. That masking plan is listed as not imported, with the part that is too long. So is one with more columns than fit.
- Imported masking plans get new ids, go to the end of the list in file order, and the first one opens.
- "Undo" removes the whole import for 8 seconds. It goes away when an imported masking plan is changed.
- Files over 1 MB are refused.
- Files are read in the browser and never uploaded.

## Agent instructions and skill

### R18. Agent instructions and skill

- A collapsed row under the work, and on the empty state, reads: "Like this tool? Here are the agentic instructions."
- Opening it shows one line, "Teach your own AI agent to plan how to mask a file the way this tool does.", then two choices and the full text.

| Button | Line under it | What it does |
|---|---|---|
| Copy instructions | "Use it once. Paste it into any AI chat." | Copies the text without the settings block at the top of the file |
| Download skill | "Keep it. Add it to an agent that supports skills, and it is there whenever you ask for a masking plan." | Downloads `plan-csv-masking.zip` |

- Both come from one file, `src/tools/csv-masker/SKILL.md`. The settings block is the part between the two `---` lines.
- The zip holds one folder, `plan-csv-masking/`, with `SKILL.md` inside. The folder name matches `name` in the file.
- The text is the same for everyone and never includes the visitor's work. The site does not call any AI service.
- The format in `SKILL.md` is the "Copy as Markdown" layout, so what the agent writes can be pasted into Import. If one changes, the other changes with it.

## Exports

| Export | Scope | Format |
|---|---|---|
| Copy as Markdown | Open masking plan | The layout below |
| Download CSV | All masking plans | `masking-plans.csv`. One row for each column, and one for a masking plan without any. Columns: plan, file, rows that stand out, why these rows can be shared, settings, row, column, what to do with it, made-up name, why it can stay, looks like, rows with a value of their own, rows that show a hidden value, values that could not be read, missing, masking plan number |
| Download backup | All masking plans | The saved JSON, as a file |
| Restore backup | All masking plans | Reads a backup file. Asks before replacing existing work |

"missing" is the status of the plan, or empty when it is Ready.

"Copy as Markdown" and "Download CSV" hold the plan and the counts, and can be imported. They never hold a value from the file. "Download the masked copy" and "Copy the note" are for other people.

```
## Orders for the agency

- **File:** 1,204 rows, 6 columns.
- **Rows that stand out:** 0

| Column | What to do with it | Made-up name | Why it can stay | Looks like | Rows with a value of their own | Rows that show a hidden value | Values that could not be read |
| --- | --- | --- | --- | --- | --- | --- | --- |
| customer | Mask | Client |  | Names |  |  |  |
| email | Remove |  |  | Email addresses |  |  |  |
| birth_date | Only the year |  |  | Birth dates | 0 |  | 0 |
| city | Keep |  |  |  | 0 | 0 |  |
| order_id | Keep |  | An old order number that nobody can look up | IDs | 0 | 0 |  |
| notes | Remove |  |  | Text that people typed |  |  |  |
```

An unfinished masking plan exports too. Fields without text are left out. Empty cells stay empty. An empty one says "No columns yet."

## Screens

Two parts as in `DESIGN.md`: a sidebar with the tool list and "Your masking plans" with a New masking plan button, and the editor.

- **Empty state:** "Share the file, not the people in it", then "Start a plan, open a CSV file and choose what happens with each column: keep it, mask it, remove it or make it less exact. You get a masked copy, and you see what it still gives away. Your file stays on this device, and its rows are never saved.", with "Start your first masking plan", "See it with sample masking plans", "Import masking plans" and "Restore backup".
- **Editor:** title, with "Export" and a menu with "Duplicate masking plan" and "Delete masking plan" beside it, then "The file", "What we noticed", "The columns" with "Add a column" and "Add several at once", "What the copy still gives away", "The matches", "Before you share it" with its field, "The masked copy", "The note to send along", "The list of real values", then the agent instructions. The callout and the counts are in the bottom bar.
- **Under 700px:** the list is the first screen. Opening a masking plan shows the editor with a back button. The phone's own back button also returns to the list, and going back again leaves the tool. A refresh keeps the masking plan open, and a new visit starts at the list.

## Acceptance criteria

### Masking plans

- **AC-1 (allows)** Given no masking plans, when I choose "Start your first masking plan", then a new masking plan called "Untitled plan" is created, selected and open, with its title ready to type over.
- **AC-2 (allows)** Given a masking plan, when I choose "New masking plan", then it goes to the top of the list and opens.
- **AC-3 (allows)** Given a masking plan, when I delete it and choose Undo within 8 seconds, then it returns in its original position with everything in it.
- **AC-4 (allows)** Given a masking plan, when I duplicate it, then "Copy of" it is at the top with everything in it, and changing the copy leaves the first as it was.
- **AC-5 (edge)** Given a title of exactly 80 characters, when I type one more, then the extra character is not accepted. Given a title of only spaces, then it is "Untitled plan" again.
- **AC-6 (allows)** Given a masking plan, when I choose "Add a column", then a new row is at the end, ready to type in.
- **AC-7 (allows)** Given a masking plan with three columns, when I delete the second and choose Undo, then it returns in its place with everything in it.
- **AC-8 (allows)** Given two rows copied from a spreadsheet, when I paste them under "Add several at once", then both are added at the end, and Undo takes them away.
- **AC-9 (refuses)** Given pasted rows with one that is too long, when I add them, then nothing is added and the message names the line.
- **AC-10 (refuses)** Given a masking plan with 100 columns, then no more can be added, and the tool says so.

### Opening the file

- **AC-11 (refuses)** Given a CSV file, when I open it, then nothing of it is saved until I have said whether its first row holds the headings.
- **AC-12 (edge)** Given a file without headings, when I choose "No, there are no headings", then the columns are called "Column 1" and so on, the first row is in the copy like the others, and nothing of it is saved.
- **AC-13 (allows)** Given a file with names, emails, phone numbers, addresses, IDs, card numbers, birth dates and notes, when I open it, then "What we noticed" names each of those columns, and says that the list can miss some.
- **AC-14 (allows)** Given those, when I choose "Use the suggestions", then only the columns it noticed get a choice, and Undo takes it back.
- **AC-15 (refuses)** Given a file that isn't a CSV file, when I open it, then it says why, and nothing changes.
- **AC-16 (allows)** Given a plan with choices, when I open the next file, then my choices are still there, the check is gone, and a new column has no choice.

### Choosing

- **AC-17 (refuses)** Given one column without a choice, then the status is "Choose for every column", and no copy can be made.
- **AC-18 (refuses)** Given a column that looks private and has "Keep", then the status is "Look at a column". A reason, "Mask" or "Remove" closes it.
- **AC-19 (allows)** Given "Mask", then each value is a made-up one, the same each time, also in another letter case and in another column with the same word.
- **AC-20 (allows)** Given "Remove", then neither the column nor its heading is in the copy.
- **AC-21 (allows)** Given a less exact choice, then the copy has only the year, the year and month, the number rounded down or the first 3 characters.
- **AC-22 (refuses)** Given a value that can't be read as a date or a number, or one of 3 characters with "Only the first 3 characters", then the copy has "(hidden)", and the page counts it.

### Checking

- **AC-23 (refuses)** Given a masked name that is also in a kept column, alone or in a sentence, when I check the copy, then the status is "Look at the matches", and a reason under "Why it can stay" doesn't help.
- **AC-24 (refuses)** Given rows that are the only one with their mix of kept values, when I check the copy, then the page says how many before any download, and the status is "Look at the rows that stand out" until there is a reason.
- **AC-25 (refuses)** Given a checked copy, when I change a choice, then the check is out of date and the download is gone.
- **AC-26 (refuses)** Given I deleted a column of the file from the plan, when I check the copy, then it says which one, and no copy can be made.
- **AC-27 (allows)** Given a file of 100,000 rows, then the page can still be used while it checks, and "Stop" ends it.
- **AC-64 (refuses)** Given a masked or removed name, when a kept column has one part of it as a whole word, then that is a match with its row, and there is no copy. "Maryland" is no match for "Mary".
- **AC-65 (allows)** Given a hidden name with a short or common word in it, such as "Will" or "Bo", when a kept column has that word, then the page asks once for that word in that column, and "It's a coincidence" answers it for all its rows.
- **AC-66 (refuses)** Given a hidden name, in one column or in two, when a kept column has a username made from it, then that is a match. A longer word that only starts the same isn't, and neither is a shared mailbox.
- **AC-67 (refuses)** Given a hidden ID, phone or card number, when a kept column has mostly 4-digit values and one is the last 4 digits of it, then that is a match. In a column with other values it isn't.
- **AC-68 (refuses)** Given a hidden number, when a kept column has it with letters or signs around it, then that is a match. Inside a longer number it isn't.
- **AC-69 (allows)** Given matches, then each shows what was found, what it is, its rows as a spreadsheet counts them, and the text around it. Those in the same row as the hidden value come first.
- **AC-70 (allows)** Given a match, when I say it's a coincidence, then it is answered, and I can change the answer. When all are answered, the copy can be made.
- **AC-71 (refuses)** Given a whole email address, phone number or card number in a kept column, then it can't be called a coincidence, one by one or together.
- **AC-72 (allows)** Given a match, when I choose "Remove this column", then the column has "Remove", and after the next check its matches are gone.
- **AC-73 (allows)** Given many matches in a column, when I answer the rest at once, then it asks first, and whole values other than birth dates and the ones in the same row as the hidden value stay open.
- **AC-74 (refuses)** Given matches and answers, when I look in what the browser saved, the backup, the CSV, the Markdown and the messages, then no match is in it. After a refresh the page says how to see them again.
- **AC-75 (edge)** Given thousands of matches, then every match and every row can be reached, and the page can still be used.
- **AC-76 (allows)** Given a checked copy, then the page says what the check can miss, before the download.
- **AC-77 (refuses)** Given a word of a hidden name or a username in the heading of a column that isn't removed, then that is a match too, and there is no copy until it is answered or the column is removed.
- **AC-78 (refuses)** Given a word of a hidden name or a username in the title, a reason or a made-up name, then the page says which word it is. There is no note, or for a made-up name no check, until I change it.
- **AC-79 (edge)** Given answered matches, when I check the same file again, then the answers still count, unless a match has other rows or is of another kind. After another file they are gone.
- **AC-80 (refuses)** Given a match without an answer, then there is no note and no list of real values either.
- **AC-81 (allows)** Given "first_name" kept and "last_name" masked, then the first names are no match for themselves, and "mokonkwo" in another column is one.
- **AC-82 (refuses)** Given a removed column that looks like nothing, then the page says that it wasn't looked for in the other columns.

### The copy

- **AC-28 (allows)** Given everything is in order, then the status is "Ready", no callout shows, and "Download the masked copy" gives a CSV with every row, in which a cell that starts with "=" is safe.
- **AC-29 (refuses)** Given a masked and downloaded copy, when I look in what the browser saved, the backup, the CSV and the Markdown of the plan, and the note, then no value from the rows and no name of the file is in it.
- **AC-30 (refuses)** Given a masked copy, then no masked value and no removed column is in it. A hidden value is only in another column when I said that it's a coincidence.
- **AC-31 (edge)** Given a refresh, then the plan is still there, the copy can't be downloaded, and the page asks for the file again.
- **AC-32 (refuses)** Given the list of real values, then it takes a second press after a warning to download it, and it isn't saved.
- **AC-33 (allows)** Given a Ready plan, when I choose "Copy the note", then it says "masked", what was done with each column, and that this isn't the same as anonymous.

### Saving

- **AC-34 (allows)** Given I have made a change, when I refresh the page after one second, then the change is still there and the same masking plan is open.
- **AC-35 (refuses)** Given saving is blocked by the browser, when I make a change, then a message says the work could not be saved and what is on screen is not lost.
- **AC-36 (refuses)** Given the tool is open in two tabs, when I change something in one, then the other stops saving, says so, and lets me choose which work to keep.
- **AC-37 (refuses)** Given saved work that cannot be read, when I open the tool, then nothing is saved over it until I choose "Start again", and I can download the old file first.

### Exports

- **AC-38 (allows)** Given a Ready masking plan, when I choose "Copy as Markdown", then the clipboard holds it in the layout under "Exports", and a confirmation appears.
- **AC-39 (allows)** Given masking plans with and without columns, when I download CSV, then it has the columns in the listed order, one row for each column, and one row for a masking plan without any.
- **AC-40 (edge)** Given text containing a comma, a double quote and a "=" at the start, when I download CSV, then that cell is intact when opened in Excel, and no formula runs.
- **AC-41 (refuses)** Given existing masking plans, when I restore a backup, then I am asked to confirm before anything is replaced, and cancelling changes nothing.
- **AC-42 (refuses)** Given a file that is not a valid backup, when I try to restore it, then nothing changes and a message says the file could not be read.

### Import

- **AC-43 (allows)** Given a CSV downloaded from this tool, when I import it into an empty tool, then everything matches the original, including commas, quotes, text that starts with "=", and two masking plans with the same title.
- **AC-44 (allows)** Given text made by "Copy as Markdown", when I paste it into Import, then the preview shows that masking plan, and adding it gives the same work.
- **AC-45 (refuses)** Given I have two masking plans, when I import three more, then I have five, the first two are unchanged, and Undo within 8 seconds removes all three and nothing else.
- **AC-46 (refuses)** Given the preview is open, when I cancel, then nothing is added.
- **AC-47 (refuses)** Given a CSV with no "plan" column, when I choose it, then nothing is added and the message names the missing column.
- **AC-48 (edge)** Given a file with one good masking plan and one with a title of 81 characters, then the preview offers the good one and says why the other cannot be imported.
- **AC-49 (edge)** Given a CSV saved by Excel with semicolons, Windows accents, columns in a different order and a line break in a cell, then it imports correctly and the line break is a space.
- **AC-50 (refuses)** Given a CSV with text after the last column, then that masking plan is left out with the reason. Given text under a column with no heading, then the preview says it will not be imported.
- **AC-51 (refuses)** Given pasted text with a note after the columns, when I preview it, then the note is named and is not in any field.
- **AC-52 (refuses)** Given I have just imported three masking plans and changed one, then Undo is no longer offered.

### Agent instructions and skill

- **AC-53 (allows)** Given the row is closed, when I open it and choose "Copy instructions", then the clipboard holds the text of `SKILL.md` without its settings block, and a confirmation appears. That is the only difference with the downloaded skill.
- **AC-54 (refuses)** Given I have work saved, when I copy the instructions or download the skill, then none of my text is in either.
- **AC-55 (edge)** Given the example inside `SKILL.md`, when it goes through the import code, then it gives one Ready masking plan with no errors.
- **AC-56 (refuses)** Given `SKILL.md`, then it says never to ask for the rows of the file, never to call the result anonymous, and never to choose "Keep" without saying what it could give away, and to ask for notes without names.
- **AC-57 (refuses)** Given the clipboard is blocked by the browser, when I choose "Copy instructions", then a message says so and the text is selected for copying by hand.
- **AC-58 (allows)** Given the row is open, when I choose "Download skill", then I get `plan-csv-masking.zip`, which holds only `plan-csv-masking/SKILL.md`, with a name and a description that agents accept.

### Use

- **AC-59 (allows)** Given only a keyboard, when I tab through the editor, then I can reach and use every field and every button.
- **AC-60 (allows)** Given only a keyboard, then I can make a masking plan, copy it, delete it and bring it back.
- **AC-61 (allows)** Given a screen 390px wide and texts at their limit without a space, when I open a masking plan, then the page does not scroll sideways.

### Sample masking plans

- **AC-62 (allows)** Given no masking plans, when I choose "See it with sample masking plans", then the tool opens with 15 sample masking plans, some "Ready" and some not, and every status is there.
- **AC-63 (refuses)** Given I have masking plans of my own, when I change or delete a sample, then my own masking plans are unchanged, and "Go to your own masking plans" shows them.

## Out of scope

- Sending masking plans to another tool, or importing another tool's files
- Any AI on the site
- Excel files. They have to be saved as CSV first
- Calling a file anonymous, or saying that it follows a law
- Masking only the names inside a text, and finding names that are in no other column
- Made-up values that look real, such as a made-up name or a working email address
- Moving dates or adding noise to numbers
- Changing the order of the rows

## Decisions to confirm

The product owner confirmed the first six on 2026-12-26, with the plan of milestone 60.

The others were chosen without the product owner, as the simplest option that fits `PRODUCT.md`.

| Question | Choice |
|---|---|
| Can a match be called a coincidence? | Yes, each one, except a whole email address, phone number or card number. Those are never there by chance |
| Is a part of a hidden name found, such as "Ann"? | Yes, as a whole word. The page asks about short and common words, once for each word in a column |
| When are the last 4 digits looked for? | In columns with mostly 4-digit values. In others, too many are chance |
| Are the answers saved? | No. They would say which names are in the file. After a refresh, the visitor checks again |
| Which rows come first? | Those where the match is next to its own hidden value. A birth year that equals the last 4 digits of someone else's phone number is chance. In the same row, it often isn't |
| Can many be answered at once? | Yes, after a question, and not those in the same row as the hidden value. A column of cities can match hundreds of last names |
| Is a number found inside a longer number? | No, that is mostly chance. The page says so |
| What if only the first or the last name is hidden? | The whole name and the usernames are still looked for, but not the part that is kept. Otherwise every kept first name would be a match with itself |
| Is "card ending in 6789" in a text found? | Yes. The words in front leave little to chance |
| Is it open to visitors? | No, it says "Coming soon". The breaker found real values in a copy, and the product owner's rule for that case is to wait. Most of what it found is fixed, and a check like this can never find every spelling. It works in previews |
| Is every removed column looked for in the kept ones? | Only one that looks private. A removed column can have the same everyday words as a kept one, such as "open", and then no copy could be made |
| What happens with a column that looks private and is kept? | It needs a reason. The tool can be wrong about what a column is, so a reason is enough |
| What can't be skipped? | A choice for every column, the check before a copy, an answer to every match, and a whole email address, phone number or card number in a kept column |
| Can rows that stand out be shared? | Yes, with a reason. In many files every row is different, and only a person can say if that matters |
| Why ask about the first row? | Headings are saved. In a file without headings, the first row would be a real person |
| Is the name of the file saved? | No. It can be the name of a person. The copy is called "masked.csv" |
| Is there a button to keep all other columns? | No. Each kept column should be looked at once |
| What does a value become that can't be made less exact? | "(hidden)". It is never shown as it is |
| Are the made-up values the same in the next file? | No. They start again at 1, because the list that links them is never saved |
| Can an agent do the masking? | No. It only helps to plan, from the headings. The rows should never leave the device |
