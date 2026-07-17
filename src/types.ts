/**
 * Configuration for {@link ResilientHttpClient}.
 *
 * Inlined and decoupled from the original Conway-Research/automaton project
 * so this package carries zero runtime dependencies.
 */
export interface HttpClientConfig {
  /** Per-attempt request timeout in ms (default: 30_000). */
  baseTimeout: number;
  /** Max number of retries after the first attempt (default: 3). */
  maxRetries: number;
  /** HTTP status codes that count as retryable failures (default: [429, 500, 502, 503, 504]). */
  retryableStatuses: number[];
  /** Base delay in ms for exponential backoff (default: 1_000). */
  backoffBase: number;
  /** Ceiling for a single backoff delay in ms (default: 30_000). */
  backoffMax: number;
  /** Consecutive failures before the circuit breaker opens (default: 5). */
  circuitBreakerThreshold: number;
  /** How long the circuit stays open once tripped, in ms (default: 60_000). */
  circuitBreakerResetMs: number;
  /** Allow plain http:// for loopback hosts only; https is always required otherwise (default: false). */
  allowHttpOnLoopback: boolean;
}

export const DEFAULT_HTTP_CLIENT_CONFIG: HttpClientConfig = {
  baseTimeout: 30_000,
  maxRetries: 3,
  retryableStatuses: [429, 500, 502, 503, 504],
  backoffBase: 1_000,
  backoffMax: 30_000,
  circuitBreakerThreshold: 5,
  circuitBreakerResetMs: 60_000,
  allowHttpOnLoopback: false,
};
