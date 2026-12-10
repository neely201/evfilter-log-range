import assert from "node:assert/strict";
import test from "node:test";
import {
  buildFilters,
  chunkRange,
  FilterError,
  normalizeTopic,
  parseBlockRange,
} from "../src/filter.ts";
import { processJsonl } from "../src/jsonl.ts";

test("parses inclusive block windows", () => {
  assert.deepEqual(parseBlockRange("18000000-18001000"), {
    from: 18000000,
    to: 18001000,
  });
  assert.deepEqual(parseBlockRange("42"), { from: 42, to: 42 });
});

test("rejects reversed windows", () => {
  assert.throws(() => parseBlockRange("9-3"), FilterError);
});

test("chunks ranges without gaps", () => {
  assert.deepEqual(chunkRange({ from: 10, to: 14 }, 2), [
    { from: 10, to: 11 },
    { from: 12, to: 13 },
    { from: 14, to: 14 },
  ]);
});

test("normalizes topics", () => {
  assert.equal(normalizeTopic("0xDD"), "0xdd");
  assert.throws(() => normalizeTopic("dd"), FilterError);
});

test("builds hex filters for each chunk", () => {
  const filters = buildFilters(parseBlockRange("18000000-18001000"), {
    topics: ["0xDD"],
    chunkSize: 500,
  });
  assert.equal(filters.length, 3);
  assert.equal(filters[0].topics?.[0], "0xdd");
  assert.match(filters[0].fromBlock, /^0x/);
  assert.match(filters[0].toBlock, /^0x/);
});

test("processes jsonl requests", () => {
  const output = processJsonl(
    '{"range":"18000000-18001000","topics":["0xDD"],"chunkSize":500}\n\n',
  );
  const lines = output.split("\n");
  assert.equal(lines.length, 3);
  assert.match(lines[0], /"fromBlock":"0x/);
});

test("skips blank jsonl lines", () => {
  const output = processJsonl(
    '\n{"range":"7-8","topics":["0xDD"]}\n\n',
  );
  assert.equal(output.split("\n").length, 1);
  assert.match(output, /"fromBlock":"0x7"/);
});
