# English Tutor Studio

A private studio for one-on-one English lessons (built for Preply tutoring). Books: Grade 6 *Top Goal 3* and Grade 1 *We Can! 1* (Part 1).

- **Students:** a profile for each learner with a *progress orbit* (mastery per unit), skill bars,
  homework history and lesson notes.
- **Teach mode:** screen-share slides for every unit (words with audio, grammar rules, live practice
  questions, readings, a word wheel) with a timer, stars and quick notes.
- **Homework missions:** built in a few clicks from about 550 original grammar questions plus vocabulary games,
  readings and writing. Paste one message into the lesson chat.
- **Results come back through the chat:** the student taps *Copy my result*, pastes it, and you click it.
- **Grade 1 (young learners):** picture-and-sound activities (listen and tap, first letter, big/small letters,
  letter tracing, counting, Talk Time phrases) with English + Arabic instructions.
- **Ability report:** level, skills, strong and weak topics, trend and work habits for every student, plus a
  parent report in English or Arabic, a placement check and level exams that show progress.
- **A real recorded voice:** every word and sentence is pre-recorded with a natural neural voice (Kokoro, US male),
  so it sounds the same on every device. It also installs as an app and works offline.

Start here: **[docs/SETUP.md](docs/SETUP.md)**.

## Run it locally (to try it)

```
python -m http.server 8000
```
then open <http://localhost:8000>. (Opening `index.html` directly from the folder won't work, because browsers
block loading the lessons from `file://`.)

## Project layout

| Path | What it is |
|---|---|
| `index.html`, `css/app.css` | The page and its design (light/dark, phone → projector) |
| `js/student/player.js` | The homework player students use |
| `js/exercises.js` | The 12 exercise types |
| `js/young.js` | The Grade 1 activity types (tap, letters, tracing, counting, phrases) |
| `js/generator.js` | Builds varied homework sets from the unit packs |
| `js/teacher/*.js` | Studio, student pages, library, Teach mode, homework builder, results, settings |
| `js/teacher/report.js` | Ability report, parent report, printable report |
| `js/students.js` | Students, notes, results, mastery, result links |
| `content/courses.json` | The list of books (courses); add a new book here |
| `content/g6/u0…u9.json` | Grade 6 unit packs: words, grammar questions, readings, writing |
| `content/g1/u0…u5.json` | Grade 1 unit packs: picture words, phrases, letters, chants |
| `audio/` | Recorded voice clips (`index.json` + one MP3 per word or sentence) |
| `sw.js`, `manifest.webmanifest`, `icons/` | Offline support and "install as app" |
| `backend/Code.gs` | Google Apps Script that stores results in your Sheet |
| `docs/CONTENT_FORMAT.md`, `docs/CONTENT_FORMAT_G1.md` | How unit packs are written (Grade 6 style and Grade 1 style) |
| `tools/validate.mjs` | `node tools/validate.mjs` checks every unit pack |
| `tools/make_audio.py` | Records the voice clips for any new or changed text (see below) |

## Re-recording the voice after editing content

Any text without a recording falls back to the best voice on the device. To record new clips (one-time setup:
`pip install kokoro-onnx lameenc` and download `kokoro-v1.0.onnx` + `voices-v1.0.bin` into a folder):

```
python tools/make_audio.py --models <that folder>
```

It only records what's missing, then updates `audio/index.json`.

All sentences, questions and reading texts are original. They follow the *Top Goal 3* and *We Can! 1* syllabuses (vocabulary
and grammar targets) but don't copy the book. Don't publish the PDF books.
