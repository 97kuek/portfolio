---
lang: "en"
routeSlug: "prompt-engineering"
title: "Prompt Engineering Basics"
description: "In my work as an AI engineer, getting a prompt right is 80% explaining the work and 20% writing technique. Here’s how I write, organize and test instructions."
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

When I bounce ideas off Claude or ChatGPT, I rarely get exactly what I want on the first try. A few exchanges usually get me there. Then I start a different task and find myself making the same corrections all over again.

I could put that feedback into my custom instructions or write a skill for it. But when I sit down to do that, I get stuck. I can point to exactly what I’d change in the answer in front of me. Writing an instruction that will also work next time is surprisingly hard.

The term “prompt engineering” makes me think of writing techniques. In my experience as an AI engineer, getting a prompt right is about **80% putting the work into words and 20% technique**.

Once I can explain what I look at and how I make a decision, asking AI to do the work gets much easier. Here’s how I go about it.

## Think of AI as a capable colleague on their first day

I start with something a senior colleague taught me.

> A model’s life begins when a request comes in and ends when it finishes generating its answer.

I picture a very capable colleague on their first day. They pick things up quickly, but knowing the name of a department tells them little about how the people there make decisions. The same goes for terms we’ve coined on a project. I use everyday language where I can. If I need a particular term, I define it up front and use it consistently.

When I’m unsure how much context to include, I ask myself, “**When would the model make the wrong call without this sentence?**” If nothing comes to mind, I take it out and see what happens.

## Decide what counts as correct

Before I can improve a prompt’s accuracy, I need to know what a correct answer looks like.

I start by asking **what the person receiving the output will do next**. What has to be right for them to use it as is? Which mistakes would force them to redo the work? The answers tell me what to measure.

For my own work, I look at what I’ve had to correct lately. When I’m working with a client, I ask to watch them do the work as well as talking it through.

- What evidence led them to that decision?
- What would have changed their mind?
- When information is missing, who do they ask, and what do they ask for?

If the people doing the work disagree, we settle on a shared standard first. Those decisions give me both the rules to put in the prompt and the criteria for grading the answers.

I go into more detail about evaluation criteria and measuring accuracy in my article on the PoC phase.

https://97kuek.pages.dev/en/blog/ai-poc

## Write the prompt

Once I know what context to provide and what counts as correct, I write the prompt in the same order each time.

**Role → Task → Rules → Output format**

That order helps me narrow down what went wrong when I get an unexpected answer. Was the task ambiguous? Did I leave out a rule?

**Role.** I specify a role when the reader’s point of view affects the decision. With recent models, I can often leave it out if the perspective makes no difference.

**Task.** I write one sentence covering what the model receives, what it needs to do and what it should return. A long sentence usually means I’ve started listing individual conditions. I move those into the rules.

**Rules.** This is where I write down the criteria I worked out earlier. What counts as evidence? What falls within scope? What should the model do if it can’t make a decision? If two conditions apply at once, I say which takes priority.

**Output format.** This depends on who will use the answer and how. For a person, I lead with the information they need to make their next decision. For software, I specify types and required fields in JSON Schema. In the prompt, I explain what each field means and how to choose its value.

## When should the AI use this instruction?

As I work through the rules, it’s tempting to keep adding “one more thing” to a single prompt.

Sending the whole thing every time is a chore. Worse, a rule can end up influencing an unrelated task.

So I ask myself **when I want the AI to remember each instruction**. That tells me where to put it.

| When I need it | Where I put it |
| --- | --- |
| Every time I use AI in my day-to-day work | Custom instructions |
| Whenever I work on a particular project | The repository’s `AGENTS.md` |
| Only when I ask for a specific kind of work | My skill’s `SKILL.md` |
| A one-off request or material that changes each time | The message I send with that request |

In Codex, for instance, I put project conventions in `AGENTS.md`.

When I write a skill, I use the `description` field to describe the requests that should trigger it. The body covers the decisions specific to that task. I keep each rule in one place. If I duplicate it, it’s easy to update one copy and end up with conflicting instructions.

I use the same principle when I build applications for clients. I think about who will maintain the instructions after launch.

Sometimes I put the rules needed to reach a baseline level of accuracy in the system prompt, which the client rarely touches. The client can then fine-tune the results in their custom instructions by adding a few examples of the answers they want. This is known as few-shot prompting.

## How I improve prompt accuracy

Fixing one mistake can cause the model to get a previously correct answer wrong. That’s why I repeat these three steps.

1. Run the current prompt on the full evaluation set to establish a baseline.
2. Review each mistake and fix its cause.
3. Rerun the same inputs and count both fixes and new mistakes.

### 1. Measure a baseline

I collect inputs for evaluation. Alongside everyday requests, I include borderline cases, incomplete inputs and rare mistakes that would have serious consequences.

I keep the data I use to refine the prompt separate from the data I save for the final check. It’s the same idea behind training, validation and test sets in machine learning.

I run the current prompt on every case in the evaluation set. The result is my baseline. **I save each answer** so I can put the old and new answers side by side later and see exactly which decisions changed.

For each case, I keep the source material, the input that actually reached the model, the model’s output and the expected answer together. I also record the prompt version, model and settings.

### 2. Review each mistake and decide where to fix it

Once I’ve calculated accuracy, I spend most of my time on this step. I write a short note on why each mistake happened and group the cases by cause.

| What happened | What I check |
| --- | --- |
| The model missed something relevant | Did the evidence reach the model? If there’s a rule, can the model tell that it applies to this input? |
| The model included something outside the scope | Is the reference answer correct? Which sentence leaves room for an overly broad interpretation? |
| The content is right but the format differs | Can I score both forms as equivalent? If the conversion follows a fixed rule, can I do it in code? |
| The answer changes for the same input | When I repeat the run under the same conditions, which decisions change and how often? |

**Some mistakes are best fixed outside the prompt.** If preprocessing dropped a crucial piece of evidence, I need to fix preprocessing. If I revise the reference answers, I rescore the saved baseline outputs against the new criteria too.

When the prompt is at fault, I look for what the inputs behind similar errors have in common. Rewriting one decision rule can save me from adding a separate exception for every mistake.

### 3. Count both fixes and new mistakes

I rerun the entire evaluation set, keeping everything else the same. I count the cases that went from **wrong to right** and the ones that went from **right to wrong**.

If those counts match, overall accuracy stays the same. But if the model misses fewer items and raises more false alarms, the amount of work someone has to review can change. That’s why I track precision and recall separately for extraction and classification. Precision tells me what fraction of the items the model returned were correct. Recall tells me what fraction of the relevant items it found. Which matters more depends on the consequences we identified at the start.

For a skill I’ve written, I check two things separately. Did the right requests trigger it? Did the answers improve once it ran? Editing the body of a skill won’t change an answer if the skill never loaded.

If results vary, I run both versions the same number of times and compare the averages and the spread. For work applications, I also compare latency, token counts and costs, including retries. Finally, I check whether the improvement holds on the data I set aside.

## What stays useful when the model changes?

A new model may get the same answers right without instructions the previous one needed.

When I switch models, I first leave the prompt alone and compare the results. Then I remove the instructions I’d added to work around the previous model’s weaknesses and run the evaluation again.

Prompt-writing techniques can age quickly as models improve. What stays useful is the work I’ve done to explain what I look for and how I make decisions.

Those corrections I kept making while bouncing ideas around can become instructions for my next request once I write down why I made them. If I keep the original input and the corrected answer, I also have a test case for the next model.

For me, getting a prompt right is **80% putting the work into words and 20% writing technique**.

The next time you correct an AI answer, take a moment to write down one sentence about **what led you to that decision**. The next time you ask the model to do the same job, add that sentence to your prompt.
