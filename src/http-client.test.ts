import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ResilientHttpClient,
  CircuitOpenError,
  assertSecureUrl,
} from "./http-client.js";

const realFetch = globalThis.fetch;

/** Install a fetch stub for one test and auto-restore afterwards. */
function stubFetch(
  t: { after: (fn: () => void) => void },
  impl: (url: string, init?: RequestInit) => Promise<Response>,
): { calls: number } {
  const state = { calls: 0 };
  globalThis.fetch = (async (url: unknown, init?: RequestInit) => {
    state.calls++;
    return impl(String(url), init);
  }) as typeof fetch;
  t.after(() => {
    globalThis.fetch = realFetch;
  });
  return state;
}

test("circuit opens after threshold consecutive failures", async (t) => {
  stubFetch(t, async () => {
    throw new Error("network down");
  });

  const client = new ResilientHttpClient({
    circuitBreakerThreshold: 3,
    maxRetries: 0,
    circuitBreakerResetMs: 60_000,
  });

  // 3 consecutive failures trip the breaker; each still throws the raw error.
  for (let i = 0; i < 3; i++) {
    await assert.rejects(
      client.request("https://example.com"),
      /network down/,
    );
  }

  assert.equal(client.isCircuitOpen(), true);

  // Next call short-circuits with CircuitOpenError before touching fetch.
  await assert.rejects(
    client.request("https://example.com"),
    (err: unknown) => err instanceof CircuitOpenError,
  );
});

test("retryable status (503) retries then succeeds", async (t) => {
  let n = 0;
  const stub = stubFetch(t, async () => {
    n++;
    return n === 1
      ? new Response("busy", { status: 503 })
      : new Response("ok", { status: 200 });
  });

  const client = new ResilientHttpClient({
    maxRetries: 2,
    backoffBase: 1,
    backoffMax: 5,
    circuitBreakerThreshold: 10,
  });

  const res = await client.request("https://example.com");
  assert.equal(res.status, 200);
  assert.equal(stub.calls, 2);
});

test("assertSecureUrl enforces https, allows loopback http", () => {
  assert.throws(() => assertSecureUrl("http://example.com"), /HTTPS required/);
  assert.doesNotThrow(() => assertSecureUrl("https://example.com"));
  assert.doesNotThrow(() => assertSecureUrl("http://localhost"));
});

test("success resets the failure counter", async (t) => {
  let fail = true;
  stubFetch(t, async () => {
    if (fail) throw new Error("boom");
    return new Response("ok", { status: 200 });
  });

  const client = new ResilientHttpClient({
    maxRetries: 0,
    circuitBreakerThreshold: 10,
  });

  await assert.rejects(client.request("https://example.com"), /boom/);
  assert.equal(client.getConsecutiveFailures(), 1);

  fail = false;
  const res = await client.request("https://example.com");
  assert.equal(res.status, 200);
  assert.equal(client.getConsecutiveFailures(), 0);
});
