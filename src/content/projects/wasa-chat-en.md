---
lang: "en"
routeSlug: "wasa-chat"
title: "WASA Chat"
image: "../../assets/photos/wasa-test-flight.jpg"
imageAlt: "A human-powered aircraft with long wings moving over a runway, with people running alongside it."
description: "I designed the retrieval system and built a RAG chatbot for WASA. It searches the club wiki and public documents and cites the sources behind its answers."
fromDate: "2026-08"
code: "https://github.com/97kuek/wasa-chat"
url: "https://wasa-chat.pages.dev/"
urlLabel: "Member site"
example: "#sample-answer"
types:
  - "product"
  - "open-source"
programmingLanguages:
  - "Go"
  - "Python"
  - "TypeScript"
skills:
  - "Go"
  - "Python"
  - "TypeScript"
  - "RAG"
  - "LLM"
  - "Google Cloud Run"
  - "Firestore"
  - "Cloudflare Pages"
  - "Docker"
selected: true
---

## <span id="overview-1">Overview</span>

I built a RAG chatbot for the handover at [WASA, my human-powered aircraft club at Waseda University](/en/blog/hello).

WASA keeps the build and design knowledge of decades on a handover wiki, and every year of members
adds another layer to it, until it is hard to read at all.

![Wing ribs lined up along the spar in the WASA workshop](../../assets/photos/wasa-wing.webp)

I wrote WASA Chat after I had left the project, but the question behind it came from my own year on
the executive team, when the handover material was enormous and difficult to make sense of:

“Is there a way for members to reach what they want to know quickly?”

That is what I set out to answer, and my work as an AI engineer pointed at a chatbot members could
ask in their own words.

The index currently draws on the handover wiki, the official site, and the flight simulator guide
(FEE).

## Sample answer

![Asking how to apply for a load test; the answer links back to the document it came from](../../assets/photos/wasa-chat-answer.png)

## <span id="features-1">Features</span>

- Citation-backed chat, including questions with attached images
- A shared assistant and up to 30 conversations of history
- An admin view for usage, estimated API budget, document updates, and audit logs
- Admin rights granted to individual wiki accounts instead of one shared account

## Architecture

The interface runs on Cloudflare Pages, while authentication, retrieval, answer generation, and the
admin API run on Cloud Run. The index — which contains wiki text — lives in a private Cloud Storage
bucket, and history and usage data go to Firestore.

Rather than fetching from the wiki on every question, the system searches an index built ahead of
time. That keeps answers fast and keeps load and cost on external services low. Admins can check for
changed documents from the dashboard, but rebuilding the index and shipping it to production stays a
deliberate, human-reviewed step.

## Status

The project is in production and in an accuracy-improvement phase. Because it will be handed over to
future members, the reasoning behind each design decision and the operational runbooks are kept as
documentation in the repository.

The code is MIT licensed; the wiki content and retrieved data belong to the WASA project and are not
covered by that license.
