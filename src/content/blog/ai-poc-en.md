---
lang: "en"
routeSlug: "ai-poc"
title: "How I Approach an AI Proof of Concept"
description: "How many forms can people skip reviewing at 99% field accuracy?"
createdAt: 2026-12-12
draft: false
guideLabel: "Plan an AI proof of concept"
tags:
  - "poc"
  - "llm"
authors:
  - "keitaro"
image: "../../assets/photos/ai-poc.png"
stage: "evergreen"
---

Suppose a model extracts ten fields from each of 100 forms. It gets 990 of the 1,000 fields right. That's 99% accuracy.

How many forms can the operator skip opening tomorrow? I can’t tell from that result.

If all ten errors are on one form, only one needs correction. Spread them across ten forms and ten need correction. Unless the operator can tell which forms contain mistakes, they still have to check all 100.

The hard part of an AI proof of concept is **asking a question that will let the team make a decision at the end**. Here I’ll use a request to cut data entry time. All numbers are illustrative.

## Bring a hypothesis to the interview

My first hypothesis is that an AI draft will save typing time. I ask the person doing the work to process two forms in front of me, an ordinary one and a recent one that took extra effort.

- What starts the job? Which registration step marks the end?
- Why did you open another screen? What were you comparing?
- When you can't decide, who do you ask and what do you ask them?
- If someone finds an error later, how much work do you repeat?

If typing takes 30 seconds and comparing the form with a purchase order takes three minutes, perfect transcription saves at most 30 seconds. I’d also test opening the matching purchase order and putting the disputed fields side by side.

Those observations inform the implementation. Code can compare order numbers directly. Deciding whether an abbreviation refers to the same product requires a rule from the operator.

## Try the first few cases in the intended interface

I start with all the inputs for one case and ask for all the fields needed for registration. When a case fails, I separate recognition, retrieval and judgment to locate the error.

If retrieval returned the wrong purchase order, changing the comparison prompt won't fix it. Supply the correct purchase order directly and see whether the decision changes.

For debugging, I need the source form, retrieval candidates, full model input and output, and correction history under a single case ID. A reviewer might need only the disputed field beside the original document. Handing over a spreadsheet of every log entry pushes engineering work onto the reviewer.

I ask operators to try a few cases early. If they reopen a PDF every time they need evidence, those clicks belong in the timing.

## Measure the current workflow

Start the clock when the operator opens the form and stop after they check and register it. Use those same boundaries with and without AI. [Google Cloud's pilot guidance](https://cloud.google.com/blog/topics/consulting/why-ai-pilots-stall-in-the-first-few-weeks) also discusses establishing a baseline with the people doing the work.

A 20-second response means different things if the operator can work on another form or has to wait. I record system latency and occupied staff time separately.

For monthly savings, I multiply the time saved per form by the monthly volume of each form type and sum the results. A test set rich in exceptions helps find failures. Its mix rarely reflects actual workload.

## Test skipping review while people still check every form

The opening example looks different when scored at the form level.

| Error distribution | Correct fields | Fully correct forms |
| --- | --- | --- |
| Ten errors on one form | 990 / 1,000 | 99 / 100 |
| One error on each of ten forms | 990 / 1,000 | 90 / 100 |

Take the second row. Before the trial, flag forms that could skip review if the purchase order number matches and line items add up to the invoice total. Have the operator check every form without seeing the flags. Compare the two records afterward.

| Proposed route | No correction | Correction needed |
| --- | ---: | ---: |
| Skip review | 78 | 2 |
| Human review | 12 | 8 |

The rule would skip 80 forms. **Two of those 80 would still contain errors, or 2.5%.** Of the ten forms that need correction, the rule would route eight to a person, or 80%.

I’d open the two missed forms first. If the amounts matched but the supplier was wrong, stricter amount checks wouldn't help. I’d look for a signal in the inputs that would also be available in production.

## Show what each change contributed

Keep forms and scoring rules fixed. Save results for the baseline, preprocessing alone and then preprocessing plus the revised prompt. If a reference label changes, rescore the saved outputs too.

For repeated runs I report the number of trials, mean and cases that fluctuate. I include retries in cost per form and distinguish longer inputs from extra calls.

An interim report should make the next decision clear.

> Two of the 80 candidates for skipping review still had errors. I propose keeping full review and timing registration with the draft and source side by side. Could we select the operators and form types for that trial?

Drafting alone might save time even if every form still needs review. Before the next trial, agree on the time savings that justify the cost and the errors that would stop deployment even if they happened only once.
