# Changelog

## 1.4.1

### Changed

- Released at 1.4.1 with the other packages. No change to this package.

## 1.4.0

### Changed

- `hashKey` costs half as much for keys that hold objects or nested arrays. The hash of every key is the same as before (`[KEY-DEPTH-1]` to `[KEY-DEPTH-4]`).
- Structural sharing of fresh data takes under half the CPU time, `invalidate({ key })` and the other filters about a quarter, and a filter with `exact` looks its query up instead of comparing every one.

## 1.3.0

### Changed

- `hashKey`: zero-allocation fast path for primitive keys and flat primitive key arrays.

## 1.2.0

### Changed

- Released at 1.2.0 with the other packages. No change to this package.

## 1.1.2

### Changed

- Released at 1.1.2 with the other packages. No change to this package.

## 1.1.1

### Changed

- Released at 1.1.1 with the other packages. No change to this package.

## 1.1.0

### Changed

- Released at 1.1.0 with the other packages. No change to this package.

## 1.0.6

### Changed

- Released at 1.0.6 with the other packages. No change to this package.

## 1.0.5

### Fixed

- Structural sharing returns a new array when the new data differs only by trailing holes.

## 1.0.4

### Changed

- Released at 1.0.4 with the other packages, which share one version. No change to this package.

## 1.0.3

### Fixed

- A throw in a mutation's `onSettled` after a success is reported like other callback errors; it no longer fails the call, runs `onError` (a rollback after a good write) or runs `onSettled` twice.
- The garbage-collection timer of an unobserved entry is unref'd in Node, so server-rendered pages no longer keep the process (and the per-request client) alive for `gcTime`.
- Smaller bundles with the same behavior. Production builds of table, query and virtual throw short codes (`TABLE_DUPLICATE`, `QUERY_LIMIT`, `VIRTUAL_KERNEL`) instead of the development messages; each package's README lists them.

## 1.0.2

### Fixed

- A `gcTime` or `retryDelay` above 2147483647 ms is capped at the longest a timer can wait; before, such a `gcTime` removed an unobserved entry after one millisecond and such a retry delay retried at once.
- A `refetchInterval` of `Infinity` (or `NaN`) no longer polls in a hot loop, and one above 2147483647 ms is capped.
- `reset()` of `useMutation` also ignores a call that is still running, so its late result no longer turns the status back from `idle`.
- `persist` reports a corrupt stored mutation list, a paused mutation whose key is not plain data, and a storage that refuses to delete an unusable cache, instead of dropping them silently.

## 1.0.1

### Changed

- Released at 1.0.1 with the other packages, which share one version. No change to this package.

## 1.0.0

### Added

- Reactive queries, infinite queries and mutations with keyed caching and invalidation.
- Optional offline, scope, inspection and hydration features with a full preset.
- `persist` (`@shadow-js/query/persist`): keeps the cache in a storage (`localStorage`, IndexedDB, React Native) with
  `maxAge`, `buster`, `shouldPersist`, throttled writes (flushed on `pagehide`), size caps, quota and error handling that
  never throws into app code, a restore that shows data with no loading state, and `BroadcastChannel` sync between tabs.
- `queue` (`@shadow-js/query/queue`): retries wait while the browser is offline; mutations made offline wait in a queue
  (`isPaused`), replay one at a time in call order on reconnect, and `client.resumePausedMutations()` replays on demand.
  `useMutation` takes `networkMode`.
- `persist({ mutations })` stores queued mutations and replays them after a reload (at least once, one tab per call
  through Web Locks where available).
- `createDehydrationStream` and `hydrateFromStream` (`@shadow-js/query/server`): queries that finish after the shell are
  appended to a streamed response and read as the browser parses them.
- Hydrated and restored fetch times ahead of the local clock are clamped to now.
