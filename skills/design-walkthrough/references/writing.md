# Clear design explanations

Write about the design as a seasoned designer speaking plainly. Aim for the person's requested "80% of the way to ASD-STE100": short, direct sentences and consistent terms, with the design vocabulary needed for precision. This is a writing preference, not a claim of STE compliance.

## What a step needs

Usually one or two sentences: the decision and the reason it matters here. Establish a specific problem first when the scene needs it. Let the preview carry visible detail.

Use an action title for a decision, a concrete issue title for a critique, or the question being resolved for an alternative. Avoid generic titles such as "Improving the experience".

- Use active verbs: group, align, separate, reveal, retain, label, collapse, move.
- Keep a sentence near 15–20 words where practical. Use complete sentences; do not drop articles or make telegraphic fragments to shorten them.
- Use one term for one thing. Preserve UI labels and useful terms such as hierarchy, progressive disclosure, grouping, affordance, and navigation.
- Name the affected object and consequence. "This improves clarity" is incomplete until the reader knows what becomes clearer and why.
- Remove throat-clearing: "We can consider", "It is important to note", "This creates a more seamless experience".
- Avoid repeating "Before… After…" when the comparison already shows both. Describe the decision or the change in meaning.
- Keep revisions, capture settings, code branches, and test history out of the main explanation unless they change the user's interpretation.
- Put a material tradeoff next to its decision. Avoid an exhaustive costs section full of unrelated implementation details.
- Check the scope of words such as everything, nothing, always, and faster. Name the actual content or behavior, and explain the mechanism when a benefit has not been measured.

Aim for 20–40 body words per step. The builder warns above 45 words. A flow or architecture decision may need more context; edit for purpose rather than compliance with a count. Likewise, ten steps can be justified by ten distinct decisions. Merge steps that repeat one idea.

## Examples across design domains

| Situation | Explanation |
| --- | --- |
| Visual hierarchy | "Give Create its own surface. The contrast separates the main action from the supporting controls." |
| Information architecture | "Keep rooms that play together in one group. The list now shows the playback relationship without requiring the reader to compare room labels." |
| Flow | "Open task details in a sheet. The current phase stays visible, so completing a short task does not lose the user's place." |
| State and consequence | "Show what each room is playing before it joins. Joining replaces that audio, so the consequence needs to be clear before the tap." |
| Tradeoff | "Use each room's slider for its own volume. This makes the list consistent; group volume moves one tap deeper." |

These are patterns for reasoning, not stock sentences to paste into unrelated work. Ground the reason in the actual task and evidence.

## Keep observation and intent distinct

An observed change, a recorded reason, and an inferred benefit can coexist in one step. Use separate claim metadata when that distinction matters. Record whether a reason came from a human, an agent, or an unknown author. An agent's prior note is a record of that agent's reasoning, not proof of human designer intent.

Do not invent a chronology, rejected alternative, user test, or motivation. Explain an editorial sequence as editorial when readers could mistake it for work history. Keep that qualification once in shared provenance rather than repeating it in every paragraph.

Read the visible copy against its evidence before delivery. A source link or an inferred-status label does not repair an unsupported sentence. When uncertainty could change the decision, state the open question in the artifact rather than leaving it only in the chat reply.
