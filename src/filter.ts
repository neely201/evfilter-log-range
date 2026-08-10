export interface BlockRange {
  from: number;
  to: number;
}

export interface LogFilter {
  fromBlock: string;
  toBlock: string;
  address?: string;
  topics?: string[];
}

export interface FilterOptions {
  topics: string[];
  address?: string;
  chunkSize?: number;
}

export class FilterError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FilterError";
  }
}

const DECIMAL = /^(?:0|[1-9]\d*)$/;
const TOPIC = /^0x[0-9a-f]{2,64}$/;
const ADDRESS = /^0x[0-9a-f]{40}$/;

function parseDecimal(value: string, label: string): number {
  if (!DECIMAL.test(value)) {
    throw new FilterError(`${label} must be a decimal integer`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw new FilterError(`${label} exceeds the safe integer range`);
  }
  return parsed;
}

export function parseBlockRange(spec: string): BlockRange {
  const match = /^(\d+)(?:-(\d+))?$/.exec(spec.trim());
  if (match === null) {
    throw new FilterError("block range must look like 18000000-18001000");
  }
  const from = parseDecimal(match[1], "from block");
  const to = match[2] === undefined ? from : parseDecimal(match[2], "to block");
  if (from > to) {
    throw new FilterError("from block must not exceed to block");
  }
  return { from, to };
}

export function toQuantity(value: number): string {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new FilterError("block number must be a non-negative safe integer");
  }
  return `0x${value.toString(16)}`;
}

export function normalizeTopic(topic: string): string {
  const normalized = topic.trim().toLowerCase();
  if (!TOPIC.test(normalized)) {
    throw new FilterError(`invalid topic: ${topic}`);
  }
  return normalized;
}

export function normalizeAddress(address: string): string {
  const normalized = address.trim().toLowerCase();
  if (!ADDRESS.test(normalized)) {
    throw new FilterError(`invalid address: ${address}`);
  }
  return normalized;
}

export function chunkRange(range: BlockRange, chunkSize: number): BlockRange[] {
  if (!Number.isSafeInteger(chunkSize) || chunkSize <= 0) {
    throw new FilterError("chunk size must be a positive integer");
  }
  if (range.from > range.to) {
    throw new FilterError("from block must not exceed to block");
  }
  const chunks: BlockRange[] = [];
  let cursor = range.from;
  while (cursor <= range.to) {
    const end = Math.min(range.to, cursor + chunkSize - 1);
    chunks.push({ from: cursor, to: end });
    cursor = end + 1;
  }
  return chunks;
}

export function buildFilter(
  range: BlockRange,
  topics: string[],
  address?: string,
): LogFilter {
  const filter: LogFilter = {
    fromBlock: toQuantity(range.from),
    toBlock: toQuantity(range.to),
  };
  if (address !== undefined) {
    filter.address = normalizeAddress(address);
  }
  if (topics.length > 0) {
    filter.topics = topics.map(normalizeTopic);
  }
  return filter;
}

export function buildFilters(range: BlockRange, options: FilterOptions): LogFilter[] {
  const chunkSize = options.chunkSize ?? 1000;
  return chunkRange(range, chunkSize).map((chunk) =>
    buildFilter(chunk, options.topics, options.address),
  );
}

export function encodeFilters(filters: LogFilter[]): string {
  return filters.map((filter) => JSON.stringify(filter)).join("\n");
}
