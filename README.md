# Assignment 2 — Solidity and Ethereum Development Tools

Nurzhan Bakirov · SE-2524 · Astana IT University · Blockchain Technologies 1

## Week 5 defense

Public repository: https://github.com/nbrzhan/blockchain-assignment-2

- Week 3 code in contracts/week3/PracticeCounter.sol follows the MIT example from AITU, Blockchain Technologies 1, Week 3 Practice Exercises, page 5. The instructor example uses Solidity 0.8.39 with Cancun, optimization disabled. SeatRequests.sol is an additional exercise on mappings, branching and cancellation.
- Use `npm ci --ignore-scripts --no-audit --no-fund`, then `npm run compile`, `npm test` and `npm run demo`. The demo uses a fresh local Hardhat instance. It checks owner and count, follows the events for add(2) and add(3), then confirms InvalidAmount and NotOwner. The unchanged count is 5. The direct call to the public getter works for a guest. See logs/week3-demo.txt and logs/defense-tests.txt.
- In test/week3.js, expectError checks the exact error selector. A revert from a different guard cannot satisfy that test. An owner can add 1 through 5 inclusive. An unauthorized add(0) fails the owner check before the amount check. In test/lab.js the failed transferFrom test verifies that an allowance reduction is rolled back.
- The public repository contains code and local evidence. Full-resolution screenshots and the report travel in the separate submission ZIP. The local test addresses are unrelated to public Sepolia deployments.
- AI disclosure: OpenAI Codex assisted with Solidity and JavaScript implementation, explanations, formatting and test execution. Verification used Hardhat assertions, Ganache receipts, replay and source compilation. The author must explain the code and verify any public deployment against Sepolia.

## Reviewing the completed Sepolia run

Both contracts showed Source Code Verified (Exact Match) on Sepolia Etherscan. Open the two source links on report page 24. The submission ZIP contains logs/Sepolia-evidence.json separately from this public repository. After npm ci, run `node scripts/receipts.js` inside the extracted ZIP. The script checks receipt consistency, the event emitter and arguments, the token mint and all three fees offline. Check the transaction hashes against Etherscan for independent confirmation.

The public counter ends at 2. The local demo also calls add(3) and ends at 5. In the public write, MetaMask used a type 4 transaction to a delegation manager. The wallet interface checks the inner zero-value add(2) payload and the event emitted by the counter. It also supports a direct call. Do not redeploy to demonstrate existing receipts.

## Optional fresh Sepolia deployment and verification

Use a dedicated test account. Never enter a seed or private key in this project. After compilation run `COURSE_ADDRESS=your_public_address npm run sepolia` with a full 42-character address. Visit http://127.0.0.1:41739 in Chrome. The browser signer in sepolia/wallet.js requests only Sepolia chain 11155111. The local server in scripts/deploy.js checks the creation and runtime bytecode first. Each transaction needs explicit confirmation in MetaMask. Keep the same browser and origin to resume. Check existing activity before repeating any transaction.

1. Deploy PracticeCounter with zero value. Verify owner, initial count and receipt.
2. Submit add(2) once. The app compares the CountChanged log with count().
3. Deploy CampusToken with zero value. Verify the supply and balance of 1,000. Save the JSON receipts. Do not publish wallet credentials.
4. Use the contract address on Sepolia Etherscan, Contract, Verify and Publish, Solidity Standard JSON Input. Select MIT and the exact compiler. Use verification/PracticeCounter.json with v0.8.39+commit.ce47f2c8 and verification/CampusToken.json with v0.8.26+commit.8a97fa7a. Neither constructor requires parameters. Both optimizers are disabled.
5. Alternatively, with SEPOLIA_RPC_URL and ETHERSCAN_API_KEY set privately, run `node scripts/verify.js /path/to/Sepolia-evidence.json`. This checks the creation input and requests source verification. Only an Etherscan result showing matching source counts as public verification. The files in verification/ are compiler inputs, not verification receipts.

The command `node scripts/smoke.js` runs an isolated wallet simulation, including a mainnet refusal check. It never connects to a real wallet or submits public transactions. The hardhat compiler may warn about incomplete support for stack traces on 0.8.39. Ganache may select its JavaScript fallback.

## Report guide

| Assignment section | PDF pages | Reproducible evidence |
| --- | --- | --- |
| 1. Solidity theory | 2–5 | Types, ABI, visibility and slot formulas |
| 2. Practical work | 6–8 | HelloWorld and StateLab screenshots, blocks 1, 2, 7–10 and 25 |
| 3. Gas and debugging | 9–12 | Chart on p. 10, opcode trace on p. 11, two charts on p. 12 |
| 4. Original token | 13–16 | Blocks 3 and 14–18, ledger and transfer charts on p. 16 |
| 5. Reading and comparison | 17–18 | OpenZeppelin comparator in blocks 19–24 |
| 6. Milestone 1 | 19–20 | Scope, architecture, acceptance tests and risks |
| Local verification | 21 | Hardhat gas report and local replay |
| Week 5 defense | 22–24 | Week 3 exercises, assertions, public receipts and verified contracts |
| References | 25 | Reading and evidence index |

Run `node scripts/check.js` from this directory to verify the saved evidence offline with Node.js alone. It reads the logs without creating transactions. It checks the chart inputs, the copy and alias experiment, the receipt totals and the token history.

## Verify locally

From the extracted directory, using Node.js 22 and npm 10, run

    npm ci --ignore-scripts --no-audit --no-fund
    npm test
    npm run lab
    npm run profile

The first command installs the locked dependencies. The compiler uses the local solc package. The tests compile the source and run 15 checks. Use npm run gas for a new reporter file. The original gas screenshot is from the first 11 tests. The replay uses its own temporary Ganache chain and needs no running server, wallet, keys or public RPC. On some Node versions Ganache prints a native WebSocket compatibility warning before selecting its JavaScript fallback.

Expect 25 matching receipts and final balances of 810, 100 and 90 CAMP. FAIL on rows 17 and 23 means the intentional overspending transactions reverted. A failed check in the replay exits with a nonzero code. The replay uses captured creation inputs to preserve compiler metadata. It checks gas, status, deployment addresses and event payloads. Hashes and timestamps can change when a chain is recreated.

The profile command uses newly compiled ArrayLab creation code on a separate in-process chain. It deploys one fresh instance per call. It compares 27 gas readings against logs/batches.csv and checks each array item, length and Batch event. The eight-element rows also match the original Remix calldata and gas. Deployment costs are excluded from all batch sizes. The first column is the input length. savedB and savedC are differences in gas units against naive. Figure 4 divides each difference by naive and multiplies by 100. The zero-length control appears in Table 8.

## Manual Remix reproduction

Use a fresh working copy for a new capture. The reference logs are part of the submission.

1. Start the optional standalone local network with npm run chain. The address is http://127.0.0.1:8754 and the chain ID is 1337. The deterministic development accounts are public test fixtures. Never fund them on a public network.
2. Open contracts/Lab.sol in Remix. Select 0.8.26, Shanghai and disabled optimization. Compile, then choose the external HTTP provider with the local URL. Use account A, the first account. B and C are the next two in logs/state.json.
3. Deploy HelloWorld. Read message, setMessage with Welcome SE-2524, then read again. The reads are calls. Deploy CampusToken and three ArrayLab instances. Deploy StateLab twice with (7,11) and (17,23).
4. In the first StateLab call copyOnly(99) and byReference(99), reading pair after each. Check probe and read the second pair. In Remix Debugger open the block 2 transaction, select the setMessage call and inspect the internal _store step in Execution trace.
5. Call naive, cached and packed in that order, once each on a different fresh ArrayLab with [1,2,3,4,5,6,7,8]. Transfer 120 CAMP from A to B and 70 from A to C. This completes the first 15 blocks.
6. In a separate terminal in the working copy, after npm test, run node scripts/run.js --capture. This optional command writes new files in logs. It completes the B to C transfer, rejected debit, self-transfer, OpenZeppelin benchmark and paid getter. It only targets the local Ganache endpoint and checks the chain and account. Run node scripts/inspect.js for the receipt list. Stop the local server with Ctrl+C.

## Evidence

- contracts/Lab.sol contains all four original contracts. Only the independent benchmark in contracts/Reference.sol imports OpenZeppelin.
- logs/transactions.json holds the Ganache transaction objects and receipts. Each object has tx.input, receipt.status and receipt.gasUsed in hexadecimal. logs/summary.json and logs/deployments.csv index the block numbers and addresses.
- logs/state.json contains slot reads, account histories and array results. logs/opcodes.json summarizes counts and gas. The gzip files hold raw debug_traceTransaction results. For example, gzip -dc logs/trace-2.json.gz prints the full setter trace.
- logs/batch-receipts.json contains 27 deployment and call receipt pairs for the additional series. scripts/profile.js generates the comparison with logs/batches.csv.
- logs/reporter.txt and logs/tests.txt record the original Hardhat run. Mixed test averages cover different data from the controlled Ganache measurements.
- evidence contains original Remix, debugger and terminal screenshots. terminal1 shows the Ganache RPC query. terminal2 shows the Hardhat Gas Reporter. The project proposal describes planned work, separate from the deployed contracts.
