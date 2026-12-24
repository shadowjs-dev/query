import { canonicalKey } from "@shadow-js/router/core";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hashKey } from "../src/index";

/** The format written the plain way, to check the shipped code against at every depth. */
function reference(value: unknown): string {
  if (value === null) return "z";
  if (value === undefined) return "u";
  if (typeof value === "boolean") return value ? "T" : "F";
  if (typeof value === "number") return `n${Object.is(value, -0) ? "0" : String(value)};`;
  if (typeof value === "string") return `s${JSON.stringify(value)};`;
  if (Array.isArray(value)) return `[${Array.from(value, reference).join(",")}]`;
  const record = value as Record<string, unknown>;
  const parts = Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${reference(record[key])}`);
  return `{${parts.join(",")}}`;
}

const nested = (depth: number, inner: unknown): unknown[] => {
  let value: unknown = inner;
  for (let at = 0; at < depth; at += 1) value = at % 2 === 0 ? [value] : { child: value };
  return [value];
};

describe("key text at any depth", () => {
  it("[KEY-DEPTH-1] shallow and deep plain data are written in the one format", () => {
    const leaf = fc.oneof(
      fc.string(),
      fc.double(),
      fc.integer(),
      fc.boolean(),
      fc.constant(null),
      fc.constant(undefined),
      fc.constant(-0),
    );
    const { tree } = fc.letrec((tie) => ({
      tree: fc.oneof(
        { depthSize: "large", withCrossShrink: true },
        leaf,
        fc.array(tie("tree"), { maxLength: 4 }),
        fc.dictionary(fc.string(), tie("tree"), { maxKeys: 4 }),
      ),
    }));
    fc.assert(
      fc.property(fc.array(tree, { maxLength: 4 }), (key) => {
        const expected = reference(key);
        expect(hashKey(key)).toBe(expected);
        expect(canonicalKey(key)).toBe(expected);
      }),
      { seed: 20261223, numRuns: 500 },
    );
  });

  it("[KEY-DEPTH-2] each depth around the direct path's limit gives the same text", () => {
    for (let depth = 0; depth < 9; depth += 1) {
      const key = nested(depth, { b: [1, "x"], a: undefined });
      expect(hashKey(key)).toBe(reference(key));
      expect(canonicalKey(key)).toBe(reference(key));
    }
  });

  it("[KEY-DEPTH-3] very deep data does not overflow the stack", () => {
    const key = nested(50_000, 1);
    expect(hashKey(key)).toHaveLength(canonicalKey(key).length);
    expect(hashKey(key).startsWith('[{"child":[{"child":[')).toBe(true);
  });

  it("[KEY-DEPTH-4] a cycle, a class instance and a function are refused at any depth", () => {
    const cycle: unknown[] = [];
    cycle.push({ cycle });
    for (const write of [hashKey, canonicalKey] as const) {
      expect(() => write(cycle)).toThrow(/cyclic/);
      for (const depth of [0, 2, 3, 4, 7]) {
        expect(() => write(nested(depth, new Date(0)))).toThrow(/non-plain object/);
        expect(() => write(nested(depth, () => 1))).toThrow(/function value/);
        expect(() => write(nested(depth, 1n))).toThrow(/bigint value/);
      }
    }
    // The same object twice is not a cycle.
    const shared = { n: 1 };
    expect(hashKey([shared, shared])).toBe(reference([shared, shared]));
  });
});
