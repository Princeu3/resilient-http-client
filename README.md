<!-- meta-description: Resilient TypeScript HTTP client with timeouts, jittered exponential backoff, and a circuit breaker for fault-tolerant outbound API requests in Node.js. Zero runtime dependencies, wraps the native fetch. -->

# resilient-http-client

**Resilient HTTP client for TypeScript & Node.js — timeouts, retries with jittered exponential backoff, and a circuit breaker.**

[![CI](https://github.com/Princeu3/resilient-http-client/actions/workflows/ci.yml/badge.svg)](https://github.com/Princeu3/resilient-http-client/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

A tiny, **zero-runtime-dependency** wrapper around the native `fetch` that makes outbound API calls fault-tolerant: per-attempt timeouts via `AbortController`, automatic retries with jittered exponential backoff on retryable status codes, and a circuit breaker that stops hammering a failing upstream. It also enforces HTTPS (allowing plain HTTP only for loopback hosts) so you don't accidentally ship insecure requests.

## Why

Every service that talks to another service eventually hits timeouts, `503`s, and flaky networks. Copy-pasting the same retry-and-backoff boilerplate into every project is how bugs multiply. `resilient-http-client` packages the battle-tested pattern once:

- **Per-attempt timeouts** — each try is bounded by an `AbortController`, so a hung socket can't block forever.
- **Jittered exponential backoff** — retries spread out (`base * 2^attempt * (0.5 + random)`, capped at `backoffMax`) to avoid thundering-herd retry storms.
- **Circuit breaker** — after N consecutive failures the circuit opens and fast-fails with `CircuitOpenError` for a cool-down window, giving the upstream room to recover.
- **HTTPS enforcement** — insecure `http://` is rejected unless it targets a loopback host and you opt in.
- **Zero dependencies** — just the platform `fetch`. Works on Node.js 20+.

## Install

```bash
npm i github:Princeu3/resilient-http-client
```

> npm package coming soon. For now install straight from GitHub (the `prepare` script builds `dist/` on install).

## Quick start

```ts
import { ResilientHttpClient, CircuitOpenError } from "resilient-http-client";

const client = new ResilientHttpClient({
  baseTimeout: 5_000,          // abort each attempt after 5s
  maxRetries: 3,               // up to 3 retries on retryable statuses / network errors
  retryableStatuses: [429, 500, 502, 503, 504],
  circuitBreakerThreshold: 5,  // open the circuit after 5 consecutive failures
  circuitBreakerResetMs: 60_000,
});

try {
  const res = await client.request("https://api.example.com/v1/things", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ hello: "world" }),
    idempotencyKey: "abc-123",  // sent as the Idempotency-Key header
  });
  const data = await res.json();
  console.log(data);
} catch (err) {
  if (err instanceof CircuitOpenError) {
    console.warn(`Upstream is down, circuit open until ${new Date(err.resetAt).toISOString()}`);
  } else {
    throw err;
  }
}
```

## API

### `new ResilientHttpClient(config?: Partial<HttpClientConfig>)`

Creates a client. Any omitted config field falls back to `DEFAULT_HTTP_CLIENT_CONFIG`.

**`HttpClientConfig`**

| Option | Default | Description |
| --- | --- | --- |
| `baseTimeout` | `30_000` | Per-attempt timeout in ms (via `AbortController`). |
| `maxRetries` | `3` | Retries after the first attempt. |
| `retryableStatuses` | `[429, 500, 502, 503, 504]` | Status codes that trigger a retry and count toward the breaker. |
| `backoffBase` | `1_000` | Base delay in ms for exponential backoff. |
| `backoffMax` | `30_000` | Ceiling for a single backoff delay in ms. |
| `circuitBreakerThreshold` | `5` | Consecutive failures before the circuit opens. |
| `circuitBreakerResetMs` | `60_000` | How long the circuit stays open once tripped. |
| `allowHttpOnLoopback` | `false` | Allow plain `http://` for `localhost`/`127.0.0.1`/`::1`. |

### `client.request(url, options?): Promise<Response>`

Performs the request with timeout, retry, backoff, and circuit-breaker logic. `options` extends the standard `RequestInit` with:

- `timeout?: number` — override `baseTimeout` for this call.
- `retries?: number` — override `maxRetries` for this call.
- `idempotencyKey?: string` — sent as the `Idempotency-Key` header.

Throws `CircuitOpenError` when the circuit is open, or re-throws the underlying network error once retries are exhausted.

### Other members

- `client.isCircuitOpen(): boolean`
- `client.resetCircuit(): void`
- `client.getConsecutiveFailures(): number`
- `CircuitOpenError` — has a `resetAt` timestamp (ms) for when the circuit reopens.
- `assertSecureUrl(url, allowHttpOnLoopback = true): void` — throws on insecure URLs; exported for reuse.
- `HttpClientConfig`, `DEFAULT_HTTP_CLIENT_CONFIG` — the config type and its defaults.

## Attribution

This package was **extracted and refactored by [Prince Upadhyay](https://github.com/Princeu3)** from the MIT-licensed [Conway-Research/automaton](https://github.com/Conway-Research/automaton) project, decoupling the resilient HTTP logic from that codebase's internal APIs and types into a standalone, dependency-free library. See [NOTICE](./NOTICE) for details. Licensed under [MIT](./LICENSE).

## Keywords

circuit breaker, http client, fetch, retry, exponential backoff, resilience, timeout, typescript, nodejs, fault tolerance, jitter, backoff, api client, https
