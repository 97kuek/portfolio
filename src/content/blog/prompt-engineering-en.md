---
lang: "en"
routeSlug: "prompt-engineering"
title: "Prompt Engineering Basics"
description: "How I turn the corrections I make to AI answers into reusable instructions, measure a baseline and check what changed."
createdAt: 2026-12-12
updatedAt: 2026-12-13
draft: false
guideLabel: "Improve a prompt"
tags:
  - "prompt-engineering"
  - "llm"
authors:
  - "keitaro"
image: "../../assets/photos/prompt-engineering.png"
stage: "evergreen"
---

When I bounce ideas off Claude or ChatGPT, I sometimes figure out what I wanted only after reading the first answer. A few exchanges later I'm happy with the result. Then I start another task and find myself making the same corrections.

I'd like to put that feedback into custom instructions or a skill of my own. But as soon as I sit down to write it, I get stuck. I can say exactly what I want changed in the answer in front of me. How do I explain the judgment behind that correction so it works on the next request too?

My rough split, based on my work as an AI engineer, is **80% putting the work into words and 20% prompt-writing technique**. Once I can explain what evidence I use and what would change my decision, it becomes much easier to describe the task and grade the answers.

A new rule that fixes one failure can also break cases that used to work. That's why I run the same evaluation set before and after each change and read the cases where the answer changed. It helps me decide which corrections are worth keeping.

## How would you brief a capable colleague on their first day?

When I write prompts, I think of the model's working life as starting when a request arrives and ending when it finishes generating its answer.

Even when a service has conversation history or saved preferences, I check which information actually reaches the model on this request. I assume it knows nothing about how my workplace operates.

A very capable new colleague learns quickly, but the name of a department tells them little about how people there make decisions. I replace internal jargon with everyday language or define a term once and use it consistently.

When I'm unsure whether a sentence belongs in the prompt, I ask **which decision would be harder to get right without it?** If I can't think of one, I try removing it.

## Decide what counts as correct

I start with what the recipient will do next. Which parts of the answer have to be right for them to use it as is? Which errors would force them to redo the work?

For my own tasks, I look at what I edited most recently. For someone else's work, I ask them to walk me through it during the PoC. What evidence led to the decision? What would have changed their mind? Who do they consult when information is missing?

If people disagree, we resolve the differences first. Those decisions become both the rules in the prompt and the criteria for grading the output.

https://97kuek.pages.dev/en/blog/ai-poc

## Write the criteria into the prompt

I organize the prompt into role, task, rules and output format. That gives me a place to start looking when something goes wrong.

**Role** matters when the point of view changes a decision. With recent models I can often leave this out.

**Task** is one sentence about what the model receives, what it should do and what it should return. When the sentence gets long, I move individual conditions into the rules.

**Rules** spell out what counts as evidence, what falls within scope and what to do when the evidence is insufficient. If conditions overlap, I specify which takes precedence.

**Output format** depends on who will use the answer. For a person, I put the information they need for their next decision first. For software, I define types and required fields in JSON Schema and explain each field's meaning and selection criteria in the prompt.

[Structured output](https://developers.openai.com/api/docs/guides/structured-outputs/) can have the right shape and still contain the wrong answer. The receiving code also needs to distinguish a valid empty result from an incomplete response or a refusal.

## When should the instruction apply?

When I repeat an instruction, I think about when I want it to come into play again.

| When I need it | Where I put it |
| --- | --- |
| Across my usual interactions | Custom instructions |
| Throughout a project | The repository's `AGENTS.md` |
| Only for a particular kind of work | A skill's `SKILL.md` |
| Just for this request | The current message and its attachments |

In Codex I put project conventions in [AGENTS.md](https://developers.openai.com/codex/guides/agents-md/). For a [skill](https://developers.openai.com/codex/skills/), I describe when to use it in the `description` field and put task-specific judgment calls in the body. Duplicating rules in both places makes it easy to change one copy and forget the other.

In an API application, I keep the application's standing rules in system-level instructions and put the current request and data in the user message.

## How I improve prompt accuracy

### Measure a baseline first

I collect common requests, ambiguous cases, incomplete inputs and rare mistakes with serious consequences. I set some data aside for a final check before I start tuning.

I run the current prompt on the entire evaluation set. This is the baseline. Saving the answers lets me compare individual decisions later.

For each case I keep the source material, the actual model input, the output and the expected result together. I also record the prompt version, model and settings.

### Inspect each mistake and decide where to fix it

This is where I spend most of my time. I write a short note about each error and group cases by cause.

| What happened | What I check |
| --- | --- |
| A relevant item was missed | Did the evidence reach the model? Is it clear when the rule applies? |
| An irrelevant item was included | Is the reference answer correct? Which sentence allows an overly broad interpretation? |
| The content is correct but the format differs | Can we accept both forms or normalize them in code? |
| The answer changes between runs | Which decisions fluctuate, and how often under the same conditions? |

If preprocessing dropped the evidence, I fix preprocessing. If I correct a reference label, I rescore the saved baseline answers against the revised criteria.

When the prompt is at fault, I look for a shared decision rule behind several failures. A single change to that rule can save me from adding a separate exception for every mistake.

### Count both fixes and regressions

I rerun the evaluation set under the same conditions, changing only the part I'm testing. I compare cases that went from wrong to right with those that went from right to wrong.

If the counts match, overall accuracy stays the same. But fewer omissions and more false alarms can change how much work people have to review. For extraction and classification, I track precision, the fraction of returned items that were correct, and recall, the fraction of relevant items we found. Which matters more depends on the consequences we identified at the start.

For a custom skill, I check separately whether the right requests triggered it and whether the answers improved once it ran. Editing the body won't help a request that never loaded the skill.

If the results fluctuate, I run both versions the same number of times and compare averages and variability. I track latency, token counts and costs including retries. Finally, I check whether the improvement holds on the data I set aside.

## What survives a model change?

A new model may do just as well without instructions the previous one needed. I first change only the model and compare results. Then I remove workarounds for the old model and run the evaluation again.

The repeated corrections I made while bouncing ideas around can become reusable instructions once I write down why I made them. Keeping the original request and the corrected answer gives me a test case for the next model, too.

Sometimes a mistake is the first thing that makes me notice how I make a decision. That's why I still read individual failures. What I learn about the work stays useful when the model changes.
