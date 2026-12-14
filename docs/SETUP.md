# How to use English Tutor Studio

A private studio for one-on-one English lessons (e.g. on Preply). You keep your students, lesson notes,
homework and results. Each student gets interactive homework through a link you paste into the lesson chat.

## The everyday loop

1. **Add a student:** Studio → *Add a student* (name, avatar, level, book, goal).
2. **Teach:** open the student → **▶ Teach** (or click any planet in their *progress orbit*).
   Share your screen in the Preply lesson. Keys: **→ / ←** move between slides, **R** shows the answer,
   **N** goes to the next question, **F** is full screen. The top bar has ⏱ *Timer*, ⭐ *Stars*
   (saved to the student) and 📝 *Notes* (saved to the student's page).
3. **Give homework:** on the student's page → **＋ Homework**. Pick units and a mix (Quick check, Full unit,
   Grammar focus…), swap any question with 🔄, then **Create**. Click **Copy message for the chat** and
   paste it into the Preply chat.
4. **The student** opens the link on any phone or computer (no account needed). It greets them by name.
   They do the tasks, get instant feedback and a "try again" round, and at the end tap **Copy my result**
   and paste it into the chat.
5. **You click the result link** in the chat. It opens your studio and saves the score, every answer, and
   any writing to mark on that student's page. Their progress orbit and skills update automatically.
   (If clicking doesn't open it, go to *Homework → Got a result in the chat?* and paste the message there.)

## Grade 1 students (We Can! 1)

Choose **We Can! 1** as the book when you add the student. Everything adapts:
- **Teach** shows big picture slides: word cards (tap to hear, Arabic meaning), a *listen and point* game,
  counting, the letter wall, Talk Time speech bubbles and the unit chant (lines light up as they play).
- **Homework** uses picture-and-sound activities only, so no reading is needed: listen and tap,
  first letter, which letter, big/small letter match, **trace the letter** with a finger, counting,
  Talk Time answers, *question or not?* (intonation), *hear the first letter* (b/p, f/v), *read and tap*,
  *write it right* (capital letter and full stop), *missing letter* and *spell the word*. Homework follows the
  book's order: Talk Time → Words → Letters → Reading → Tracing → Spelling.
- **Ministry goals (7/4):** every Grade 1 student has the 35 end-of-year outcomes from the book (p. 58).
  22 of them fill in from homework; tick the others after a lesson. Every instruction is spoken and shown in English and Arabic, so a parent can help.

## Understanding your student

The student's page has an **Ability report**:
- **Level** (Beginning → Developing → Secure → Excellent) and a bar for each skill
  (Grade 6: vocabulary, grammar, reading, writing; Grade 1: words, letters & sounds, tracing, talk).
- **Practise next / Strong at:** the exact grammar points, word groups or letters, and a click opens Teach on that unit.
- **Trend** of recent homework scores and **habits** (homework done, average time, how much they fix on "try again").
- **📄 Parent report:** a short message in **English or Arabic** to paste in the chat, or a printable page.
- **🧭 Placement check** (in the homework builder): one mixed homework across all units for a new student,
  which shows where to start.
- **📝 Level exam** (homework builder, or *New level exam* on a student's page): a mixed test with no word bank, no try-again round
  and no rule cards. Grade 1 covers the whole book; Grade 6 covers Welcome up to the last unit taught. The student page compares
  it with the homework before it (or the previous exam), skill by skill, and the parent report gets a line about it.

## Goals checklists (both grades)

Each student's page has a goals card that fills in from homework, and you tick what only you can see:
- **Grade 1:** the Ministry's 35 end-of-year outcomes (7/4, *We Can! 1* p. 58), with the 25 minimum ones
  marked الحد الأدنى. 22 fill in from homework.
- **Grade 6:** the workbook's end-of-unit "I can…" self-check (6 goals × 8 units, e.g. p. 135). Words, grammar
  and reading fill in from homework, writing from your marks, and you tick listening and speaking.
  The same list appears on the Teach **Finish** slide to check together, as the book does.

The parent report and the printable report include the goals line.

## The voice and offline use

Words and sentences play a **recorded natural voice** (the same on every device). On a phone or computer,
the browser can **install** the site as an app (*Add to Home screen* / *Install*), and pages the student has
opened keep working even with a weak connection.

## Where your data lives

Everything (students, notes, homework, results) is saved **privately in your browser** on the computer you
use. Nothing is uploaded. So:

- Use the **same computer and browser** for your studio.
- Go to **Settings → Download backup** regularly. Use *Restore backup* to move to another computer.
- Students only ever see their own homework. The links contain questions, never other students' data.

## Making it a real online link (GitHub Pages, free)

The app is a simple website. To give students a link that works anywhere, it has to be hosted. GitHub Pages
does that for free:

1. Create a free account at <https://github.com>.
2. **New repository** → name it e.g. `english-tutor` → **Public** → *Create*.
3. *Uploading an existing file* → drag in everything from this folder **except the PDF books**
   (they're copyrighted, and the app doesn't need them) → *Commit changes*.
4. **Settings → Pages** → Branch `main`, folder `/ (root)` → *Save*. After 1–2 minutes your link appears,
   e.g. `https://your-name.github.io/english-tutor/`. Your studio is at that link + `#/t`.

(Claude can do these steps for you on request.)

## Optional: automatic results in Google Sheets

Not needed for Preply: the result link in the chat does the job. If you ever want results to arrive without
that step, follow the instructions in **Settings → Advanced** and paste `backend/Code.gs` into a Google
Sheet's Apps Script (Deploy → Web app → *Execute as: Me*, *Access: Anyone*).

## Adding more books later

Each book is a *course*, listed in `content/courses.json`. Its units live in their own folder as unit packs
(`docs/CONTENT_FORMAT.md`, or `docs/CONTENT_FORMAT_G1.md` for a young-learner book). A new book appears automatically in the Library and in the student form.
