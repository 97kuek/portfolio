import assert from "node:assert/strict"
import test from "node:test"
import { academicYear, reviewNeeded } from "../scripts/check-academic-year.mjs"

const current = { category: "education", startDate: "2024-04", yearOfStudy: 3 }
const before = new Date("2027-03-31T14:59:59Z")
const after = new Date("2027-03-31T15:00:00Z")

void test("the academic year changes at midnight on April 1 in Japan", () => {
  assert.equal(academicYear(before), 2026)
  assert.equal(academicYear(after), 2027)
  assert.equal(reviewNeeded([current], before), false)
  assert.equal(reviewNeeded([current], after), true)
  assert.equal(reviewNeeded([{ ...current, yearOfStudy: 4 }], after), false)
  assert.equal(current.yearOfStudy, 3)
})

void test("completed studies, jobs and ungraded entries do not trigger reminders", () => {
  assert.equal(
    reviewNeeded(
      [
        { ...current, endDate: "2027-03" },
        { ...current, category: "work" },
        { ...current, yearOfStudy: undefined },
        { ...current, startDate: "2028-04" },
      ],
      after,
    ),
    false,
  )
})
