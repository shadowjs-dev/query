/**
 * The one key format of ShadowJS caches. A query key is an array of plain data; its hash is the
 * canonical text of that data. The text is not a digest, so two different keys never collide.
 *
 * The text is the same as the router's loader-cache key for plain data (`canonicalKey` in
 * `@shadow-js/router/core`), so a loader cache, `cache(fn, key)` and a query can name one
 * resource identically. A test checks the two stay byte-identical.
 *
 * @packageDocumentation
 * @since 1.0.0
 */

/**
 * A query key: an array of plain data (null, booleans, numbers, strings, arrays and plain objects,
 * and `undefined`) that names one cache entry. Functions, class instances, Maps, Dates, symbols and
 * bigints cannot be hashed. Prefer JSON data (no `undefined`, finite numbers): `dehydrate` refuses
 * any other key.
 * @since 1.0.0
 */
export type QueryKey = readonly unknown[];

function isPlainObject(value: unknown): boolean {
  const proto: unknown = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** Encodes a primitive value, or returns `undefined` for objects/unsupported types. */
function primitiveText(value: unknown): string | undefined {
  if (value === null) return "z";
  if (value === undefined) return "u";
  if (typeof value === "boolean") return value ? "T" : "F";
  if (typeof value === "number") return `n${Object.is(value, -0) ? "0" : String(value)};`;
  if (typeof value === "string") return `s${JSON.stringify(value)};`;
  return undefined;
}

/** The general walk: iterative, so nesting depth cannot exhaust the call stack. It also refuses what is not plain data. */
function walkText(value: unknown): string {
  let text = "";
  // What is still to write, last first. A container puts its end here before its members, and stays in `inside` until then.
  const rest: (() => void)[] = [];
  const inside = new Set<unknown>();
  const visit = (current: unknown): void => {
    const simple = primitiveText(current);
    if (simple !== undefined) {
      text += simple;
      return;
    }
    if (typeof current !== "object")
      throw new TypeError(`query key: cannot hash a ${typeof current} value`);
    if (inside.has(current)) throw new TypeError("query key: cannot hash a cyclic value");
    const list = Array.isArray(current);
    if (!(list || isPlainObject(current)))
      throw new TypeError("query key: cannot hash a non-plain object (use plain data)");
    const keys = list ? current : Object.keys(current as object).sort();
    inside.add(current);
    text += list ? "[" : "{";
    rest.push(() => {
      inside.delete(current);
      text += list ? "]" : "}";
    });
    for (let index = keys.length - 1; index >= 0; index -= 1) {
      const key = list ? index : (keys[index] as string);
      rest.push(() => {
        if (index > 0) text += ",";
        if (!list) text += `${JSON.stringify(key)}:`;
        visit((current as Record<string | number, unknown>)[key]);
      });
    }
  };
  visit(value);
  for (let next = rest.pop(); next !== undefined; next = rest.pop()) next();
  return text;
}

/**
 * Writes the outer `depth` levels directly, which is all of most keys, and hands what is deeper to the walk (a cycle is
 * deeper than any limit), as it does anything that is not plain data.
 */
function textOf(value: unknown, depth: number): string {
  const simple = primitiveText(value);
  if (simple !== undefined) return simple;
  const list = Array.isArray(value);
  if (depth === 0 || !(list || isPlainObject(value))) return walkText(value);
  const keys = list ? value : Object.keys(value as object).sort();
  let text = "";
  for (let index = 0; index < keys.length; index += 1) {
    const key = list ? index : (keys[index] as string);
    if (index > 0) text += ",";
    if (!list) text += `${JSON.stringify(key)}:`;
    text += textOf((value as Record<string | number, unknown>)[key], depth - 1);
  }
  return list ? `[${text}]` : `{${text}}`;
}

/**
 * Canonical text of plain data: object keys sorted, arrays in order, strings JSON-quoted so that
 * separators inside a value cannot collide. Iterative, so nesting depth cannot exhaust the stack.
 *
 * @param value Plain data.
 * @returns The canonical text.
 * @throws TypeError for a function, symbol, bigint, non-plain object or cycle.
 * @internal
 */
export function canonicalText(value: unknown): string {
  return textOf(value, 4);
}

/**
 * Returns the hash of a query key: its canonical text, which identifies the cache entry. Equal keys
 * (as data) give equal hashes whatever the order of object properties, `-0` and `0` are the same,
 * and the hash is stable across processes, so the server and the browser agree on it.
 *
 * @param key The key, an array of plain data.
 * @returns The hash used to find the cache entry.
 * @throws TypeError when the key holds a value that is not plain data (a function, symbol, bigint,
 * class instance or cycle).
 * @example
 * import { hashKey } from "@shadow-js/query";
 *
 * const a = hashKey(["todos", { done: false, page: 1 }]);
 * const b = hashKey(["todos", { page: 1, done: false }]);
 * console.log(a === b); // true
 * @since 1.0.0
 */
export function hashKey(key: QueryKey): string {
  return canonicalText(key);
}

/**
 * True when every element of `filter` equals the element at the same position of `key`, compared
 * by canonical text. `["todos"]` matches `["todos", 1]`; `["todos", 1]` does not match `["todos"]`.
 * Used by query filters and `useMutationState`; not exported by the package.
 *
 * @param filter The prefix.
 * @param key The key tested.
 * @returns Whether `filter` is a prefix of `key`.
 * @throws TypeError when an element compared is not plain data.
 * @internal
 */
export function matchesKeyPrefix(filter: QueryKey, key: QueryKey): boolean {
  return prefixMatcher(filter)(key);
}

/**
 * {@link matchesKeyPrefix} for one filter and many keys: the text of a filter element is made once, when a key first
 * needs it.
 *
 * @param filter The prefix.
 * @returns The test of a key.
 * @internal
 */
export function prefixMatcher(filter: QueryKey): (key: QueryKey) => boolean {
  const texts: string[] = [];
  return (key) => {
    if (filter.length > key.length) return false;
    for (let index = 0; index < filter.length; index += 1) {
      const wanted = filter[index];
      const found = key[index];
      // Two strings have the same canonical text exactly when they are the same string.
      if (typeof wanted === "string" && typeof found === "string") {
        if (wanted !== found) return false;
        continue;
      }
      texts[index] ??= canonicalText(wanted);
      if (texts[index] !== canonicalText(found)) return false;
    }
    return true;
  };
}
