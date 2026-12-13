import { lookup } from "node:dns"
import http from "node:http"
import https from "node:https"
import { isIP } from "node:net"
import ipaddr from "ipaddr.js"

// Validate the actual connection address, including each redirect. Never use
// a separate preflight resolution that might differ from the socket's lookup.
export function publicAddress(address) {
  const ip = ipaddr.parse(address)
  return (
    ip.range() === "unicast" &&
    (ip.kind() === "ipv4" || ip.match(ipaddr.parse("2000::"), 3))
  )
}

function publicLookup(host, _options, done) {
  lookup(host, { all: true }, (error, records) => {
    if (error) return done(error)
    if (
      !records.length ||
      records.some(({ address }) => !publicAddress(address))
    ) {
      return done(new Error("Non-public address"))
    }
    const record = records.find(({ family }) => family === 4) ?? records[0]
    done(null, record.address, record.family)
  })
}

/** @param {URL | string} input
 * @param {{method?: 'GET' | 'HEAD', signal?: AbortSignal}} options */
export async function requestPublic(
  input,
  { method = "GET", signal = AbortSignal.timeout(6000) } = {},
) {
  let url = new URL(input)
  for (let hop = 0; hop <= 4; hop++) {
    const host = url.hostname.replace(/^\[|\]$/g, "")
    if (
      !["http:", "https:"].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.port ||
      (isIP(host)
        ? !publicAddress(host)
        : !host.includes(".") ||
          /(?:^|\.)(?:localhost|local|internal)\.?$/i.test(host))
    ) {
      throw new Error("Expected a public HTTP(S) address")
    }
    const client = url.protocol === "https:" ? https : http
    const response = await new Promise((resolve, reject) => {
      client
        .get(
          url,
          {
            agent: false,
            signal,
            method,
            lookup: publicLookup,
            autoSelectFamily: false,
            headers: {
              "User-Agent": "PortfolioLinkCheck/1.0",
              "Accept-Encoding": "identity",
            },
          },
          resolve,
        )
        .on("error", reject)
    })
    if (
      ![301, 302, 303, 307, 308].includes(response.statusCode) ||
      !response.headers.location
    ) {
      return Object.assign(response, { responseUrl: url })
    }
    response.destroy()
    url = new URL(response.headers.location, url)
  }
  throw new Error("Too many redirects")
}
