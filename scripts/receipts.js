// Offline consistency checks. Use the printed Etherscan links to check inclusion and public source.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { Interface, getAddress, ZeroAddress, formatEther } = require('ethers');

const data = JSON.parse(fs.readFileSync(process.argv[2] || 'logs/Sepolia-evidence.json', 'utf8'));
assert.equal(data.chainId, 11155111);
const owner = getAddress(data.account);
const {c,w,t} = data.records;
assert.equal(w.address, c.address);
assert.ok(c.block < w.block && w.block < t.block);
let fees = 0n;
for (const entry of [c,w,t]) {
  const r = entry.receipt;
  assert.equal(+r.status, 1);
  assert.equal(getAddress(r.from), owner);
  assert.equal(r.transactionHash, entry.hash);
  assert.equal(+r.blockNumber, entry.block);
  assert.equal(+r.gasUsed, entry.gasUsed);
  if (entry !== w) {
    assert.equal(r.to, null);
    assert.equal(getAddress(r.contractAddress), entry.address);
    console.log('Source https://sepolia.etherscan.io/address/'+entry.address+'#code');
  }
  const fee = BigInt(r.gasUsed)*BigInt(r.effectiveGasPrice);
  fees += fee;
  console.log(entry.block, entry.gasUsed, 'gas', formatEther(fee), 'ETH', 'https://sepolia.etherscan.io/tx/'+entry.hash);
}
function event(entry, signature) {
  const abi = new Interface(['event '+signature]);
  const logs = entry.receipt.logs.filter(log => getAddress(log.address) === entry.address);
  assert.equal(logs.length,1);
  assert.equal(logs[0].transactionHash,entry.hash);
  return Array.from(abi.parseLog(logs[0]).args);
}
assert.deepEqual(event(w,'CountChanged(address indexed editor,uint256 newCount)'),[owner,2n]);
assert.deepEqual(event(t,'Transfer(address indexed from,address indexed to,uint256 value)'),[ZeroAddress,owner,1000n]);
console.log('PASS | CountChanged(owner, 2) | Transfer(0, owner, 1000) | total fee',formatEther(fees),'Sepolia ETH');
