import { Fragment } from "react"
import { formatDateRange, getDateRangeSeparator } from "@/lib/date-utils"
import { getLocaleTag, type SiteLocale } from "@/lib/i18n"
import { getUIStrings } from "@/lib/ui-strings"

interface Props {
  fromDate?: Date
  toDate?: Date
  locale: SiteLocale
  precision?: "month" | "day"
}

export default function DateRange({
  fromDate,
  toDate,
  locale,
  precision,
}: Props) {
  const options: Intl.DateTimeFormatOptions | undefined =
    precision === "day" ? { day: "numeric" } : undefined
  const tag = getLocaleTag(locale)
  const parts = formatDateRange(fromDate, toDate, options, tag)
  if (!parts) return null
  const ui = getUIStrings(locale)
  const separator = (text: string) => (
    <>
      <span aria-hidden="true">{text}</span>
      <span className="sr-only" data-pagefind-ignore="">
        {" "}
        {ui.dateTo}{" "}
      </span>
    </>
  )
  return (
    <span>
      {parts.map(({ text, dateTime, isSeparator }, index) => (
        <Fragment key={index}>
          {dateTime ? (
            <time dateTime={dateTime}>{text}</time>
          ) : isSeparator ? (
            separator(text)
          ) : (
            text
          )}
        </Fragment>
      ))}
      {fromDate && !toDate && (
        <>
          {separator(getDateRangeSeparator(options, tag))}
          {ui.present}
        </>
      )}
    </span>
  )
}
