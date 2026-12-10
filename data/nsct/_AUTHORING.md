# Authoring rules for the NSCT question bank

You write ORIGINAL multiple-choice questions for a Pakistani university exam-prep portal for HEC's
National Skills Competency Test (NSCT) for BS computing students. Write every question yourself.
Do not search the web and do not copy from any website or book.

## File format (UTF-8 JSON, written with the Write tool to /home/user/lms/data/nsct/)
{"section":"<slug>","questions":[{"topic":"<short topic name>","difficulty":"easy|medium|hard",
 "question":"...","options":["A","B","C","D"],"answer":<0-3 index of the correct option>,
 "explanation":"1-2 sentences on why the answer is right"}]}

## Rules
- Exactly 4 options, exactly one correct. Spread the correct index evenly over 0,1,2,3 (count them).
- Avoid "All/None of the above". Options should be plausible distractors of similar length.
- Every question must stand alone: never refer to "the previous question", "the same link", "above".
- Code goes inline in the question string with \n line breaks (C++, Java, Python, SQL, JS, Bash as fits). Keep snippets short.
- NSCT cognitive mix: Understand 25%, Apply 30%, Analyze 25%, Evaluate 20%. So most medium/hard questions
  should be code tracing, calculations, scenarios, "which is the best choice", "what goes wrong", not bare definitions.
  Easy = recall/understand; medium = apply; hard = multi-step analyze/evaluate.
- Use Pakistani context in scenarios where natural (universities, banks, NADRA-like systems, e-commerce, telecom), but keep it neutral.
- Correctness is the top priority. Trace every code snippet and compute every number by hand, twice.
  If you are not certain of an answer, drop that question and write another.
- No duplicates or near-duplicates. FIRST read the existing file(s) for your section (listed in your task)
  and do not repeat any question idea already there. Vary numbers, scenarios and angles.
- Write in batches of about 50 questions per file so each Write stays manageable.

## Before you finish
Run: node /home/user/lms/data/nsct/_validate.mjs /home/user/lms/data/nsct/<slug>*.json
(it checks format and duplicates across all files of the section). Fix every problem it reports until it ends with OK.
Then reply with one short line: files written, counts per difficulty, and the validator's final line.
