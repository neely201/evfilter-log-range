import type { BlockRange, LogFilter } from "./filter.ts";
import {
  buildFilters,
  encodeFilters,
  FilterError,
  parseBlockRange,
} from "./filter.ts";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readBlock(value: unknown, label: string): number {
  if (typeof value === "number" && Number.isSafeInteger(value) && value >= 0) {
    return value;
  }
  if (typeof value === "string" && /^\d+$/.test(value)) {
    const parsed = Number(value);
    if (Number.isSafeInteger(parsed)) {
      return parsed;
    }
  }
  throw new FilterError(`${label} must be a non-negative integer`);
}

function readChunkSize(value: unknown): number {
  if (value === undefined) {
    return 1000;
  }
  if (typeof value === "number" && Number.isSafeInteger(value) && value > 0) {
    return value;
  }
  throw new FilterError("chunkSize must be a positive integer");
}

function readTopics(value: unknown): string[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new FilterError("topics must be an array");
  }
  return value.map((topic) => {
    if (typeof topic !== "string") {
      throw new FilterError("topic must be a string");
    }
    return topic;
  });
}

function readAddress(value: unknown): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "string") {
    throw new FilterError("address must be a string");
  }
  return value;
}

function readRange(request: Record<string, unknown>): BlockRange {
  if (typeof request.range === "string") {
    return parseBlockRange(request.range);
  }
  if (request.fromBlock === undefined || request.toBlock === undefined) {
    throw new FilterError("request needs range or fromBlock/toBlock");
  }
  const from = readBlock(request.fromBlock, "fromBlock");
  const to = readBlock(request.toBlock, "toBlock");
  if (from > to) {
    throw new FilterError("fromBlock must not exceed toBlock");
  }
  return { from, to };
}

export function filtersFromRequest(input: unknown): LogFilter[] {
  if (!isRecord(input)) {
    throw new FilterError("JSONL request must be an object");
  }
  return buildFilters(readRange(input), {
    topics: readTopics(input.topics),
    address: readAddress(input.address),
    chunkSize: readChunkSize(input.chunkSize),
  });
}

export function processJsonl(text: string): string {
  const output: string[] = [];
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (line.length === 0) {
      continue;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      throw new FilterError(`invalid JSON on line ${index + 1}`);
    }
    const encoded = encodeFilters(filtersFromRequest(parsed));
    if (encoded.length > 0) {
      output.push(encoded);
    }
  }
  return output.join("\n");
}
