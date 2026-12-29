'use strict';
// Independent series on an in-process Ganache chain. No external RPC or wallet.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const ganache = require('ganache');
const { Interface, AbiCoder, keccak256, toQuantity } = require('ethers');
const artifact = require('../artifacts/contracts/Lab.sol/ArrayLab.json');
const abi = new Interface(artifact.abi);
const baseline = require('../logs/transactions.json');
const provider = ganache.provider({
  chain: {chainId:1337, networkId:1337, hardfork:'shanghai'},
  wallet: {deterministic:true, totalAccounts:6}, logging: {quiet:true}
});
const rpc = (method,...params)=>provider.request({method,params});
const methods = ['naive','cached','packed'];
const rows = [], receipts = [];
const base = BigInt(keccak256(AbiCoder.defaultAbiCoder().encode(['uint256'],[0])));
async function submit(from, data, to) {
  const hash = await rpc('eth_sendTransaction',{from,data,gas:'0x400000',...(to?{to}:{})});
  const receipt = await rpc('eth_getTransactionReceipt',hash);
  assert.equal(Number(receipt.status),1);
  return receipt;
}
async function main(){
  const [from] = await rpc('eth_accounts');
  for(const size of [0,1,2,3,4,8,16,32,64]){
    const input = Array.from({length:size},(_,i)=>i+1);
    const row={size};
    for(const [j,method] of methods.entries()){
      const deployment = await submit(from,artifact.bytecode);
      const address = deployment.contractAddress;
      const data = abi.encodeFunctionData(method,[input]);
      const receipt = await submit(from,data,address);
      const read = async slot => BigInt((await rpc('eth_getStorageAt',address,toQuantity(slot),'latest')) || '0x0');
      const length = await rpc('eth_call',{to:address,data:abi.encodeFunctionData('length')},'latest');
      assert.equal(Number(length),size);
      for(const [i,v] of input.entries())assert.equal(await read(base+BigInt(i)),BigInt(v));
      assert.equal(receipt.logs.length,1);
      assert.equal(Number(abi.parseLog(receipt.logs[0]).args[0]),size);
      row[method] = Number(receipt.gasUsed);
      if(size===8){
        assert.equal(data,baseline[10+j].tx.input);
        assert.equal(row[method],Number(baseline[10+j].receipt.gasUsed));
      }
      receipts.push({size,method,data,deployment,receipt});
    }
    row.savedB=row.naive-row.cached;
    row.savedC=row.naive-row.packed;
    rows.push(row);
  }
  console.table(rows);
  const csv = [Object.keys(rows[0]),...rows.map(Object.values)].map(r=>r.join(',')).join('\n')+'\n';
  if(process.argv.includes('--export')){
    fs.writeFileSync('logs/batches.csv',csv);
    fs.writeFileSync('logs/batch-receipts.json',JSON.stringify(receipts,null,2)+'\n');
  } else {
    assert.equal(csv,fs.readFileSync('logs/batches.csv','utf8'));
    console.log('All 27 measured calls match the archived gas series.');
  }
}
main().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>provider.disconnect());
