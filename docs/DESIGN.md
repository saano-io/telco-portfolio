# Design

## Look

- Light by default for everyone, on warm white, whatever the device is set to (the owner's choice, 27 December 2026). Dark is a choice the visitor makes with the Light / dark button, kept on their device under `saano_theme`. Prints come out light.
- Every page carries `<html lang="en" data-theme="light">` and the short theme script at the top of the head, so nothing flashes in the wrong colours while it loads. Copy both from a neighbouring page.
- Text on a coloured chart area must be readable in both themes: use `--mix` as the second colour of a tint and `--lo` for the text on it.
- Colours come from the variables at the top of each page (`--bg`, `--panel`, `--ink`, `--dim`, `--line`, `--accent`). Use those, not new hex values, and set both the light and the dark value.
- Text is Archivo; labels and figures use the `--mono` stack. Write the list as `"Archivo",ArA,ArR,system-ui,...`: ArA and ArR hold the same width until Archivo has loaded, so nothing jumps. Weights 400 to 900, widths 78% and 100% to 125%.
- Each tool and each subject page has its own layout and accent. Don't turn them into one template, and don't copy a neighbour's layout for a new page.

## Behaviour

- One main action per screen. On a tool page it is the sample first, then the visitor's own file.
- A visitor without a file can still try: one figure to change under the sample's answer (name it in words the reader uses, and pick one that moves the answer at the first press), rows to type or paste, and the box that reads one failure code (`codes.js`). None of them needs a sign-up, and none sends what was typed.
- It must work at 360 px wide with no sideways scrolling. Wide tables scroll inside their own box.
- Buttons are at least 44 px high, everything works from the keyboard, and state is never shown by colour alone.
- Motion is decoration. It stops for visitors who ask for reduced motion, and the page makes sense without it.
- Season pictures switch themselves off after 6 January 2027, Kigali time. Test both sides of that date if you touch them.

## Words

- The business answer comes first on every page, in words a chief executive or finance head would use; the technical detail stays, in full, below it (the owner's choice, 27 December 2026). Don't replace detail with a slogan.
- A tool page opens with one question the tool settles (`<p class="dec">`), then what the tool does, then the sample's answer. Each question is different. A field answer carries one "If you decide" line under its short answer.
- The front page answers five things for the person who decides (`#decide`): what they receive, when and for how much, what they risk, what happens when evidence is thin, who answers for it. A changed price or delivery time is changed there too.
- Plain and specific. Say what it does, on what, in how long, for how much.
- No hype, no slogans, no filler, and no claim repeated further down the page.
- Technical terms are welcome when the reader uses them; spell out anything they may not.
- An error says what is wrong with the file and what to do next.
