// Local PayOS testing. Forward only the webhook, preserving the original bytes.
import { createServer } from "node:http";
import { request } from "node:https";
import { isIPv4 } from "node:net";
import { spawn } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const path = "/api/v1/payments/webhook";
const named = Boolean(process.env.TUNNEL_TOKEN);
const hostname = process.env.WEBHOOK_HOSTNAME;
const checkOnly = process.argv.includes("--check");
if ((named || checkOnly) && !/^[a-z0-9.-]+$/i.test(hostname ?? ""))
  throw new Error("Set WEBHOOK_HOSTNAME to the public hostname configured in Cloudflare.");

async function publicAddress(host) {
  const response = await fetch("https://cloudflare-dns.com/dns-query?type=A&name=" + host, {
    headers: { Accept: "application/dns-json" },
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error("Cloudflare DNS HTTP " + response.status);
  const dns = await response.json();
  const address = dns.Answer?.find(record => record.type === 1 && isIPv4(record.data));
  if (!address) throw new Error("No public A record for " + host + " (DNS status " + dns.Status + ")");
  return address.data;
}

function probe(url, address) {
  return new Promise((resolve, reject) => {
    // Override only the TCP destination. The URL still controls Host and TLS verification.
    const req = request(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(8000),
      ...(address && { family: 4, lookup: (_, options, done) => done(null, address, 4) }),
    }, async response => {
      try {
        let body = "";
        for await (const chunk of response) body += chunk;
        if (response.statusCode !== 400 || JSON.parse(body).message !== "Invalid payment notification.")
          throw new Error("Unexpected HTTP " + response.statusCode);
        resolve();
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
    req.end("{}");
  });
}

async function verify(url, signal) {
  let reason;
  for (const wait of checkOnly ? [0] : [3000, 10000, 20000, 35000, 60000]) {
    await delay(wait, null, { signal }).catch(() => {});
    if (signal.aborted) return;
    try {
      try {
        await probe(url + path);
      } catch (error) {
        if (!["ENOTFOUND", "EAI_AGAIN"].includes(error.code)) throw error;
        console.warn("Local DNS failed. Checking with Cloudflare DNS.");
        await probe(url + path, await publicAddress(new URL(url).hostname));
      }
      console.log("PayOS webhook verified (unsigned test rejected)", url + path);
      return true;
    } catch (error) {
      reason = error.cause?.code ?? error.message;
    }
    console.warn("Webhook unreachable", reason);
  }
  console.error("Webhook unavailable. Check Cloudflare DNS and tunnel routing before registering with PayOS.");
  return false;
}
if (checkOnly) {
  const ok = await verify("https://" + hostname, new AbortController().signal);
  process.exit(ok ? 0 : 1);
}
const server = createServer(async (req, res) => {
  if (req.url !== path) return res.writeHead(404).end();
  if (req.method !== "POST") return res.writeHead(405, { Allow: "POST" }).end();
  const type = req.headers["content-type"] ?? "";
  if (type.split(";")[0].trim().toLowerCase() !== "application/json")
    return res.writeHead(415).end();

  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 1024 * 1024) return res.writeHead(413).end();
      chunks.push(chunk);
    }
    const upstream = await fetch("http://127.0.0.1:8080" + path, {
      method: "POST",
      headers: { "Content-Type": type },
      body: Buffer.concat(chunks),
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    const body = await upstream.text();
    res.writeHead(upstream.status, { "Content-Type": "application/json" }).end(body);
  } catch {
    res.writeHead(502).end();
  }
});

server.listen(named ? 8787 : 0, "127.0.0.1", () => {
  const origin = "http://127.0.0.1:" + server.address().port;
  const check = new AbortController();
  const args = named ? ["run"] : ["--url", origin];
  const tunnel = spawn("cloudflared", ["tunnel", "--no-autoupdate", ...args],
    { stdio: ["ignore", "inherit", "pipe"] });
  if (named) verify("https://" + hostname, check.signal);
  tunnel.stderr.setEncoding("utf8");
  tunnel.stderr.on("data", data => {
    process.stderr.write(data);
    const url = data.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/);
    if (!named && url) verify(url[0], check.signal);
  });
  tunnel.on("error", error => console.error(error.message));
  tunnel.on("close", code => {
    check.abort();
    server.close();
    process.exitCode = code ?? 1;
  });
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => tunnel.kill());
});
