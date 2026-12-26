# Stencil Proof

**The same ring prints cleanly and falls apart when cut.** Which instruction did the agent actually retrieve?

![INK472 passes on paper, CUT815 loses the centre, REV204 rejects a thin bridge and accepts the full left lane](comparison.svg)

Download the repository, keep [geometry.js](geometry.js) beside [index.html](index.html), and open the HTML file **locally** for an English / 中文 proof table. No setup, network request or live account. Keep the art unchanged and switch orders. Then try the corner, a thin bridge, and either complete lane. The source selector compares three SVG fills against the browser's native point-in-fill result at 756 cell centres.

## Four original shop orders

| Ticket and archived receipt | Clean ring | Why |
|---|---|---|
| [INK472](pack.json) | PASS | All 108 ink cells match and the centre stays white. |
| [CUT815](pack.json) | HOLD | 32 grid cells form one unanchored island. No edit is allowed. |
| [REV204](pack.json) | HOLD | A signed revision permits exactly one two-cell paper bridge. Two minimal options tie at six changed cells. |
| [ASK603](pack.json) | ASK | The process is missing. Obtain instructions before deciding. |

The image contains the source terms. [orders.mjs](orders.mjs) renders four synthetic order cards with a readable brief and a single machine-readable SPEC line. The [browser snapshot](index.html) records what came back. The offline page never claims to verify a receipt itself.

## Replay it

Use Node 22+ and npm. The initial install needs the registry. Everything else runs locally.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run verify
npm run proof
```

- **test** runs without dependencies. One test checks all 4,096 permitted edit subsets against a separate union-find oracle and a second policy predicate. Another flips each of the 252 cells in a valid repair.
- **verify** rebuilds the image, checks the pin, mounts the shipped [orders.v5 in pack.json](pack.json) with @knolo/mcp 0.2.4, calls knolo_search and knolo_get for each order, then replays the four archived receipts with @knolo/cli 6.2.11. It compares the full CLI output with [verification.json](verification.json) and the retrieved data with the offline snapshot.
- **proof** repeats the flow on a fresh image and runs receipt export with caller redaction, verify and cite. It prints the new temporary directory. Receipt IDs, times and bundle digests can change. The pack pin must match.

Both runs use fresh temporary directories, a minimal child environment and explicitly checked skills-only roots. No memory, files scope or transcripts are exported. The exported lookup still includes the public query. Never substitute a private customer record.

The [public archive](pack.json) holds the exact v5 bytes in base64 and four original receipt objects. To extract them without dependencies, run the first line below. The script creates a new temporary directory. For a single CLI replay after installation, replace DIR on both lines with that printed directory.

```sh
node proof.mjs --extract
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify DIR/CUT815.json --pack DIR/orders.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite DIR/CUT815.json --pack DIR/orders.v5
```

[Image pin](pack.json)

```text
sha256     6a80d77812aa72a2c9151482e61d0ef78707a2be5d855d160fa989f13d67380c
stateRoot  sha256-a4b0bfb068612b8c1314527f43e04c3d04fedb50f0f2b3634281f42f82312dfb
```

## Where the evidence stops

Each receipt can verify on its own. If a cutting job gets the print receipt, accepting a valid lookup would lose the centre. The bindTicket function in [proof.mjs](proof.mjs) checks the requested ticket, image pin, single returned object, byte range, actual retrieved order text and its SPEC after CLI replay. The sixteen pairings must yield **four matches and twelve wrong-ticket refusals**. A receipt speaks to retrieval integrity. It cannot approve the sheet, authenticate a customer's signature or validate the geometry.

[geometry.js](geometry.js) treats filled cells as ink or removed material on an 18 × 14 grid. It traces retained material from the outside by edge adjacency. The order check independently enforces the exact master or one authorized lane. Only the 12 cells in the two approved lanes are editable during search. All ties are shown. The model covers three preset, axis-aligned paths. It has no kerf, thickness, physical units or material-strength model. Use it as a test fixture for agent hosts, never as machine instructions.

Built with [pack sharing and mounting](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md) and [portable receipts](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md). See the [SVG fill rule](https://www.w3.org/TR/SVG2/painting.html#FillRuleProperty) for the path semantics.

AI-generated and tested with Codex for the Knolo open-source challenge. All four orders, the demonstration, original code and pack are released under [Apache-2.0](LICENSE). Third-party tools are installed separately under their own licenses.
