// Bounded, read-only check against the isolated staging process only.
import assert from "node:assert/strict";
const base = "http://127.0.0.1:3096";
const paths = ["/", "/shop", "/product?slug=qa-document"];
const options = {redirect:"error"};
const fixture = await fetch(base+paths[2], options);
assert((await fixture.text()).includes("QA Document"), "Missing staging fixture");
const durations = [];
let failures = 0;
const started = performance.now();
await Promise.all(Array.from({length:4}, async (_, worker) => {
  for (let i=0; i<15; i++) {
    const start = performance.now();
    try {
      const response = await fetch(base+paths[(worker+i)%3], {...options,signal:AbortSignal.timeout(10000)});
      if (!response.ok || !(await response.text()).includes("QA Document")) failures++;
    } catch { failures++; }
    durations.push(performance.now()-start);
  }
}));
durations.sort((a,b)=>a-b);
const p95 = Math.round(durations[Math.ceil(durations.length*0.95)-1]);
console.log({requests:durations.length, concurrency:4, failures, p95ms:p95,
  requestsPerSecond: Math.round(durations.length*1000/(performance.now()-started))});
assert.equal(failures,0);
assert(p95<5000,"Staging p95 exceeded 5s");
