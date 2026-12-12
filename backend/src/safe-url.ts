import { lookup } from "node:dns/promises";
import ipaddr from "ipaddr.js";

export class UserError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/** Only public http(s) addresses. Blocks localhost, private ranges and cloud metadata, so the server can't be used to reach its own network. */
export async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new UserError("That doesn't look like a valid URL. Try something like https://example.com/article");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new UserError("Only http and https links are supported.");
  }
  if (url.username || url.password) throw new UserError("Links with a username or password are not supported.");

  const host = url.hostname.replace(/^\[|\]$/g, "");
  const addresses = ipaddr.isValid(host) ? [host] : (await lookup(host, { all: true }).catch(() => [])).map((a) => a.address);
  if (!addresses.length) throw new UserError("Couldn't find that website. Check the address and try again.");
  for (const a of addresses) {
    let ip = ipaddr.parse(a);
    if (ip.kind() === "ipv6" && (ip as ipaddr.IPv6).isIPv4MappedAddress()) ip = (ip as ipaddr.IPv6).toIPv4Address();
    if (ip.range() !== "unicast") throw new UserError("That address points to a private network, which isn't allowed.");
  }
  return url;
}
