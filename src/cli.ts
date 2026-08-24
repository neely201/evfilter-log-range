import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import {
  buildFilters,
  encodeFilters,
  FilterError,
  parseBlockRange,
} from "./filter.ts";
import { processJsonl } from "./jsonl.ts";

interface CliOptions {
  range?: string;
  topics: string[];
  address?: string;
  chunkSize: number;
  jsonl: boolean;
  help: boolean;
}

const USAGE = "Usage: evfilter <from>-<to> --topic 0x... [--topic 0x...] [--address 0x...] [--chunk 1000] [--jsonl]";

function nextValue(args: string[], index: number, flag: string): string {
  const value = args[index + 1];
  if (value === undefined || value.startsWith("--")) {
    throw new FilterError(`${flag} requires a value`);
  }
  return value;
}

export function parseArgs(args: string[]): CliOptions {
  const options: CliOptions = {
    topics: [],
    chunkSize: 1000,
    jsonl: false,
    help: false,
  };
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    if (arg === "--help" || arg === "-h") {
      options.help = true;
      continue;
    }
    if (arg === "--jsonl") {
      options.jsonl = true;
      continue;
    }
    if (arg === "--topic") {
      options.topics.push(nextValue(args, index, "--topic"));
      index += 1;
      continue;
    }
    if (arg === "--address") {
      options.address = nextValue(args, index, "--address");
      index += 1;
      continue;
    }
    if (arg === "--chunk") {
      const raw = nextValue(args, index, "--chunk");
      const parsed = Number(raw);
      if (!Number.isSafeInteger(parsed) || parsed <= 0) {
        throw new FilterError("--chunk must be a positive integer");
      }
      options.chunkSize = parsed;
      index += 1;
      continue;
    }
    if (arg.startsWith("-")) {
      throw new FilterError(`unknown option: ${arg}`);
    }
    if (options.range !== undefined) {
      throw new FilterError("only one block range may be supplied");
    }
    options.range = arg;
  }
  return options;
}

export function run(args: string[], stdin: string): string {
  const options = parseArgs(args);
  if (options.help) {
    return USAGE;
  }
  if (options.jsonl) {
    return processJsonl(stdin);
  }
  if (options.range === undefined) {
    throw new FilterError("a block range is required");
  }
  const filters = buildFilters(parseBlockRange(options.range), {
    topics: options.topics,
    address: options.address,
    chunkSize: options.chunkSize,
  });
  return encodeFilters(filters);
}

export function main(args: string[] = process.argv.slice(2)): number {
  try {
    const needsStdin = args.includes("--jsonl");
    const stdin = needsStdin ? readFileSync(0, "utf8") : "";
    const output = run(args, stdin);
    if (output.length > 0) {
      process.stdout.write(`${output}\n`);
    }
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`evfilter: ${message}\n`);
    return 2;
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main();
}
