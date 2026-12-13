---
lang: "en"
routeSlug: "ai-poc"
title: "What AI Engineers Should Consider During a PoC"
description: "Six months into my first AI engineering role, I finished a PoC. Here’s what I learned about gathering the evidence a client needs to decide whether to proceed."
createdAt: 2026-12-12
updatedAt: 2026-12-13
draft: false
guideLabel: "Plan a proof of concept"
tags:
  - "poc"
  - "llm"
authors:
  - "keitaro"
image: "../../assets/photos/ai-poc.png"
stage: "evergreen"
---

I've been working as an AI engineer for about six months. I've had the chance to sit in on several projects at my company, and the other day I wrapped up the PoC phase of a project I was responsible for.

As a new engineer, I had my hands full getting the evaluation right. All I could think about was improving accuracy. Watching other teams work and seeing my own project through changed my mind about what mattered most.

**The goal of a PoC is to give the client enough evidence to decide whether to move forward.** The model's accuracy is one piece of that evidence.

I'm writing down what I want to remember the next time I interview a client, run an evaluation or present the results.

## What the proposal promises and what the PoC has to establish

A proof of concept (PoC) is a small trial to find out whether an idea is feasible and likely to deliver the expected benefits before committing to full development.

The projects I've worked on have broadly followed this sequence.

**Proposal → Proof of concept (PoC) → Requirements → Design → Development → Operations**

Early conversations with a client often reach well into the future. How many hours could the team save each month? What could they do with that time?

During the PoC, I want to establish the conditions under which the change we proposed is possible. My first question is **what would the client need to know to start defining requirements?**

Accuracy is part of that answer. If we promised to save time, I also want to know which steps people can skip once accuracy improves and how long the remaining work will take.

## Let the work determine what to test

Before an interview, I make a rough estimate of the potential benefit. How many cases come in each month? How many minutes does each step take? Which step could we shorten? Even rough numbers tell me which assumptions could change the estimate substantially.

If a team spends hours entering data from forms, my first instinct might be to automate transcription. But the operator might spend most of that time looking for a second document to decide which value to enter. Perfect transcription would leave that search untouched.

I ask people to open their usual screens and walk me through the work. Which fields did they compare? Which source takes precedence when values disagree? When can they make the decision themselves, and when do they ask someone else?

Their answers change which documents I supply to the model and which decisions I ask it to make. The same criteria help me write the prompt and judge the answers.

https://97kuek.pages.dev/en/blog/prompt-engineering

## Measure whether the result is usable

<span id="choose-units-the-client-can-act-on">Suppose the model gets 990 of 1,000 fields right across 100 forms with ten fields each.</span> That's 99% field accuracy. How many forms can the operator skip reviewing?

If all ten errors occur on one form, one form needs correcting. If they occur on ten different forms, ten need correcting. Unless we can identify those forms in advance, the operator still has to open all 100 in either case.

If the goal is to reduce review, we first agree on when a form could bypass review. During the trial, people still check every form. We can then count how many would qualify and how many errors would have slipped through. I also ask which errors would rule out deployment even if they happened only once.

I track review and correction time, cost per case including retries, and response latency. If operators can move on to another case while the system runs, the time they spend waiting can be quite different from the system's response time. I measure both.

### Start with production inputs and outputs

If someone handpicks the documents for the trial, who will do that in production? If someone needs to reformat the output before the next system can accept it, how much time will that take?

I use inputs available in production and return the fields the next step needs. I keep diagnostic details in separate logs. When extending an existing SaaS product, I try to run the trial in its execution environment so we encounter the same permission and tool constraints.

I start by passing the required inputs together and asking for the complete output in one call. Splitting the task up front adds latency and cost before we know which steps benefit from separate calls.

When accuracy falls short, I inspect the source, the actual model input, the output and the reference answer together. Sometimes the reference labels are inconsistent. I use code for predictable transformations and arithmetic, leaving contextual judgments to the model. Then I split out only the steps that still cause problems and compare against the original approach.

## Put it in people's hands during the PoC

As soon as the initial results look promising, I want a small group of operators to try the system during their usual work. Our evaluation has only covered part of their job.

I ask what they used unchanged, what they edited and where they hesitated. Comparing their survey responses with the steps they took can reveal that even when a value was correct, they reopened the original document to double-check it.

If they need to verify the source quickly, we can try showing the relevant passage alongside the value. Hearing about this early gives us time to test whether that actually reduces review time during the same PoC.

## Explain the decision the evidence supports

Before a meeting, I agree with the team and the client on the decision we need to make. I open with what I think we should do next. That way, everyone knows what question to keep in mind as we go through the evidence.

I use the same denominators and error categories across comparisons. I show the impact of preprocessing separately from subsequent prompt changes and include the cost of each. For repeated trials I report the average and how much the results varied.

When an issue is hard to quantify, I show the input and output side by side and point out what the operator had to change. People can picture very different things when they hear that review was difficult. Looking at the same case lets us discuss the remaining work and whether it is acceptable. If we don't know how often it happens, I say so.

I finish with the workday we described in the proposal. Which steps can people skip? Where do we still need human judgment? Once we separate what we tested from what we still assume, we can decide with the client whether to start defining requirements, run another trial under different conditions or stop here.
