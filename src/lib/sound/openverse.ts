import dns from "node:dns";
import type { IncomingMessage } from "node:http";
import https from "node:https";
import { BlockList, isIP } from "node:net";

const headers = { "user-agent": "AnimationGenerator/1.0 (local explainer animation tool)" };

export async function searchAudio(params: Record<string, string>) {
  const query = new URLSearchParams({ ...params, page_size: "20" });
  const r = await fetch(`https://api.openverse.org/v1/audio/?${query}`, {
    signal: AbortSignal.timeout(8000),
    headers,
    redirect: "error",
  });
  if (!r.ok) {
    await r.body?.cancel();
    throw new Error(`Openverse ${r.status}`);
  }
  return r.json();
}

const blocked = new BlockList();
for (const range of [
  "0.0.0.0/8",
  "10.0.0.0/8",
  "100.64.0.0/10",
  "127.0.0.0/8",
  "169.254.0.0/16",
  "172.16.0.0/12",
  "192.0.0.0/24",
  "192.0.2.0/24",
  "192.168.0.0/16",
  "198.18.0.0/15",
  "198.51.100.0/24",
  "203.0.113.0/24",
  "224.0.0.0/3",
]) {
  const [ip, bits] = range.split("/");
  blocked.addSubnet(ip, Number(bits));
}
// Only global IPv6 unicast, excluding transition and documentation prefixes.
// This also rules out IPv4-mapped addresses, ULA, link-local and loopback.
const globalV6 = new BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");
blocked.addSubnet("2001::", 32, "ipv6");
blocked.addSubnet("2001:db8::", 32, "ipv6");
blocked.addSubnet("2002::", 16, "ipv6");

function unsafe(ip: string) {
  return isIP(ip) === 6 ? !globalV6.check(ip, "ipv6") || blocked.check(ip, "ipv6") : blocked.check(ip);
}

export function publicUrl(value: string) {
  const url = new URL(value);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    /(^|\.)localhost\.?$/i.test(host) ||
    (isIP(host) && unsafe(host))
  )
    throw new Error("Unsafe audio URL");
  return url;
}

export async function downloadAudio(value: string, maxBytes: number, timeout: number) {
  const signal = AbortSignal.timeout(timeout);
  let url = publicUrl(value);
  for (let hop = 0; hop <= 3; hop++) {
    // Validate the address used by the actual socket. No second lookup or pooled connection.
    const r = await new Promise<IncomingMessage>((resolve, reject) => {
      https
        .get(
          url,
          {
            headers,
            signal,
            agent: false,
            lookup(host, options, done) {
              dns.lookup(host, { family: options.family }, (err, address, family) => {
                if (err || unsafe(address)) return done(err ?? new Error("Unsafe audio address"), "", 0);
                if (options.all) done(null, [{ address, family }]);
                else done(null, address, family);
              });
            },
          },
          resolve,
        )
        .on("error", reject);
    });
    try {
      if (r.statusCode === 429) throw new Error("Rate limited");
      if (r.headers.location && [301, 302, 303, 307, 308].includes(r.statusCode!)) {
        url = publicUrl(new URL(r.headers.location, url).href);
        continue;
      }
      if (r.statusCode !== 200 || Number(r.headers["content-length"]) > maxBytes)
        throw new Error("Invalid audio response");
      const chunks: Buffer[] = [];
      let size = 0;
      for await (const chunk of r) {
        size += chunk.length;
        if (size > maxBytes) throw new Error("Audio file too big");
        chunks.push(chunk);
      }
      return Buffer.concat(chunks);
    } finally {
      r.destroy();
    }
  }
  throw new Error("Too many audio redirects");
}
