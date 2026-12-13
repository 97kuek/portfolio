import type { CollectionEntry } from "astro:content"
import { Heading, Link, Stack, Timeline } from "@chakra-ui/react"
import StaticUI from "@/components/base/StaticUI"
import DateRange from "@/components/base/DateRange"
import { localizedPath, type SiteLocale } from "@/lib/i18n"
import { getUIStrings } from "@/lib/ui-strings"

interface Props {
  entries: CollectionEntry<"experience">[]
  locale: SiteLocale
  limit?: number
}

// Show exact dates for short placements that would otherwise read as one month.
const datePrecision = (start: Date, end?: Date) =>
  end && end.getTime() - start.getTime() < 62 * 86400000 ? "day" : "month"

export default function ExperienceTimeline({ entries, locale, limit }: Props) {
  const displayed = [...entries]
    .sort(
      ({ data: a }, { data: b }) =>
        Number(!!a.endDate) - Number(!!b.endDate) ||
        (b.endDate ?? b.startDate).getTime() -
          (a.endDate ?? a.startDate).getTime() ||
        b.startDate.getTime() - a.startDate.getTime(),
    )
    .slice(0, limit)
  const ui = getUIStrings(locale)
  const groups = [
    {
      title: ui.workExperience,
      items: displayed.filter(({ data }) => data.category !== "education"),
    },
    {
      title: ui.education,
      items: displayed.filter(({ data }) => data.category === "education"),
    },
  ]
  return (
    <StaticUI>
      <Stack gap="var(--space-l)">
        {groups.map(
          ({ title, items }) =>
            items.length > 0 && (
              <Stack
                as="section"
                key={title}
                data-experience-group=""
                gap="var(--space-s)"
              >
                <Heading
                  as={limit ? "h3" : "h2"}
                  margin="0"
                  fontSize="var(--step-1)"
                  fontWeight="var(--font-weight-semibold)"
                >
                  {title}
                </Heading>
                <TimelineList
                  entries={items}
                  locale={locale}
                  compact={limit !== undefined}
                />
              </Stack>
            ),
        )}
      </Stack>
    </StaticUI>
  )
}

function TimelineList({
  entries,
  locale,
  compact,
}: Omit<Props, "limit"> & { compact: boolean }) {
  const local = (ja: string, en?: string) => (locale === "en" && en ? en : ja)
  return (
    <Timeline.Root as="ol" fontSize="var(--step--1)">
      {entries.map(({ id, data }, index) => {
        const org = local(data.org, data.orgEn)
        return (
          <Timeline.Item
            key={id}
            id={compact ? undefined : id}
            as="li"
            display="flex"
            gap="var(--space-xs)"
          >
            <Timeline.Connector
              aria-hidden="true"
              position="relative"
              flexShrink={0}
            >
              {index < entries.length - 1 && (
                <Timeline.Separator
                  position="absolute"
                  top="0.75rem"
                  bottom="-0.75rem"
                  left="50%"
                  borderLeft="1px solid var(--border)"
                />
              )}
              <Timeline.Indicator
                position="relative"
                marginTop="0.45rem"
                boxSize="0.5rem"
                borderRadius="50%"
                background="var(--accent)"
              />
            </Timeline.Connector>
            <Timeline.Content
              flex="1"
              minWidth={0}
              paddingBottom={
                index < entries.length - 1 ? "var(--space-m)" : "0"
              }
            >
              <Stack gap="var(--space-3xs)" lineHeight="1.65">
                <Timeline.Description color="var(--muted-foreground)">
                  <DateRange
                    fromDate={data.startDate}
                    toDate={data.endDate}
                    locale={locale}
                    precision={datePrecision(data.startDate, data.endDate)}
                  />
                </Timeline.Description>
                <Timeline.Title
                  fontSize="var(--step-0)"
                  fontWeight="var(--font-weight-semibold)"
                >
                  {data.orgUrl ? (
                    <Link
                      href={data.orgUrl}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      _hover={{ color: "var(--accent)" }}
                      textDecorationColor="var(--border)"
                    >
                      {org}
                    </Link>
                  ) : (
                    org
                  )}
                </Timeline.Title>
                <p>
                  {local(data.title, data.titleEn)}
                  {data.yearOfStudy &&
                    local(
                      ` B${data.yearOfStudy}`,
                      `, Year ${data.yearOfStudy}`,
                    )}
                  {!compact &&
                    data.location &&
                    ` · ${local(data.location, data.locationEn)}`}
                </p>
                {!compact && data.description && (
                  <p>{local(data.description, data.descriptionEn)}</p>
                )}
                {data.relatedLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={localizedPath(link.href, locale)}
                    alignSelf="start"
                    color="var(--accent)"
                    textDecorationColor="currentColor"
                  >
                    {local(link.label, link.labelEn)}
                  </Link>
                ))}
              </Stack>
            </Timeline.Content>
          </Timeline.Item>
        )
      })}
    </Timeline.Root>
  )
}
