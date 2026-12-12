---
lang: "en"
routeSlug: "hrs"
title: "HRS — Hotel Reservation System"
image: "../../assets/photos/hrs-home.webp"
imageAlt: "HRS home screen with a hotel photo, buttons to find a room and check a reservation, and steps for booking, check-in, and check-out below."
description: "A hotel booking web app where guests handle everything from reservation to check-out themselves, built from UML analysis and design through implementation."
fromDate: "2026-06"
toDate: "2026-07"
code: "https://github.com/97kuek/HRS"
url: "https://hrs-ruddy.vercel.app"
types:
  - "coursework"
  - "product"
programmingLanguages:
  - "TypeScript"
skills:
  - "TypeScript"
  - "Next.js"
  - "React"
  - "Prisma"
  - "PostgreSQL"
  - "Vitest"
  - "Vercel"
  - "UML"
selected: true
---

## Overview

HRS is a hotel reservation system built as part of a university course.

Three of us worked on it for three weeks, and what the exercise was really asking was
“object-oriented analysis and design in UML, and whether the result can be implemented exactly as
designed”.

## Features

| Feature | Description |
| --- | --- |
| Reservation | Book by entering dates, room, and guest details |
| Lookup | Retrieve a reservation by number and lead guest name |
| Cancellation | Cancel a reservation by number and lead guest name |
| Check-in | Verify the reservation and assign a room |
| Check-out | Confirm charges and payment method, then complete the stay |
| Email | Sent on booking, cancellation, the day before arrival, and at check-out |

The day-before reminder runs as a Vercel Cron Job every day at 9:00 JST.

## Stack

The application is TypeScript on Next.js App Router and React, with Route Handlers for the API,
Prisma for data access, and PostgreSQL (Neon or Docker) as the database. Email goes through Resend,
tests run on Vitest, and deployment is Vercel plus Neon.

## My role

On our three-person team, I [refactored the booking flow and shared API types](https://github.com/97kuek/HRS/pull/96) and [set up automated testing with Vitest](https://github.com/97kuek/HRS/pull/82).

Guests enter the reservation number and lead guest name for lookup, check-in and cancellation. Maintaining three separate forms would mean changing the same logic in three places. I extracted the shared form logic into a React hook and defined common types for the data exchanged between the UI and the API.

Tests check that the reservation number and lead guest name must match together, so we can verify the rule again after changes to the implementation.
