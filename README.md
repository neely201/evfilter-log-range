# evfilter-log-range

A TypeScript utility that turns inclusive Ethereum block windows and topic prefixes into `eth_getLogs` filters. It emits newline-delimited JSON, one filter per bounded chunk, so output can be streamed into a log collector without buffering the whole window.

Topic values are lowercased and validated as hexadecimal strings; addresses are validated as 20-byte hex values. Add `--jsonl` to read request objects from standard input with `range` and optional `topics`, `address`, and `chunkSize` fields.

```
node --experimental-strip-types src/cli.ts 18000000-18001000 --topic 0xdd --chunk 500
```
