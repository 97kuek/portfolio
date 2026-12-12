import { Breadcrumb } from "@chakra-ui/react"
import { Fragment } from "react"
import StaticUI from "@/components/base/StaticUI"
import { localizedPath, type SiteLocale } from "@/lib/i18n"
import { getUIStrings } from "@/lib/ui-strings"

export interface BreadcrumbItem {
  href?: string
  label: string
  icon?: string
}

interface Props {
  items: BreadcrumbItem[]
  locale: SiteLocale
}

export default function Breadcrumbs({ items, locale }: Props) {
  const ui = getUIStrings(locale)
  return (
    <StaticUI>
      <Breadcrumb.Root aria-label={ui.breadcrumbNav} maxWidth="100%">
        <Breadcrumb.List
          display="flex"
          alignItems="center"
          gap="var(--space-2xs)"
          fontSize="var(--step--1)"
          color="var(--muted-foreground)"
        >
          <Breadcrumb.Item flexShrink={0}>
            <Breadcrumb.Link
              href={localizedPath("/", locale)}
              _hover={{ color: "var(--accent)" }}
            >
              {ui.home}
            </Breadcrumb.Link>
          </Breadcrumb.Item>
          {items.map(({ label, href }, index) => (
            <Fragment key={href ?? label}>
              <Breadcrumb.Separator aria-hidden="true">/</Breadcrumb.Separator>
              <Breadcrumb.Item minWidth="0" truncate>
                {href && index < items.length - 1 ? (
                  <Breadcrumb.Link
                    href={href}
                    _hover={{ color: "var(--accent)" }}
                  >
                    {label}
                  </Breadcrumb.Link>
                ) : (
                  <Breadcrumb.CurrentLink
                    color="var(--foreground)"
                    title={label}
                  >
                    {label}
                  </Breadcrumb.CurrentLink>
                )}
              </Breadcrumb.Item>
            </Fragment>
          ))}
        </Breadcrumb.List>
      </Breadcrumb.Root>
    </StaticUI>
  )
}
