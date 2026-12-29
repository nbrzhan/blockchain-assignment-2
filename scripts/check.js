'use strict';
// Read-only check of the evidence. Only Node.js standard modules are required.
const {readFileSync}=require('node:fs');
const {gunzipSync}=require('node:zlib');
const assert=require('node:assert/strict');
const rows=require('../logs/transactions.json');
const index=require('../logs/summary.json');
const state=require('../logs/state.json');
const batches=require('../logs/batch-receipts.json');
const read=file=>readFileSync(__dirname+'/../logs/'+file);
const plot=read('batches.csv').toString().trim().split(/\r?\n/).slice(1).map(s=>s.split(',').map(Number));
assert.equal(index.length,25);
assert.equal(rows.length,25);
for (const [i,{tx,receipt:r}] of rows.entries()){
  const s=index[i];
  assert.equal(tx.hash,r.transactionHash);
  assert.equal(s.hash,tx.hash);
  assert.equal(s.block,i+1);
  assert.equal(Number(r.blockNumber),s.block);
  assert.equal(s.status,Number(r.status));
  assert.equal(s.gas,Number(r.gasUsed));
  assert.equal(s.address,r.contractAddress||tx.to);
  assert.equal(s.status,[17,23].includes(s.block)?0:1);
}
const trace=n=>JSON.parse(gunzipSync(read('trace-'+n+'.json.gz'))).structLogs;
const setter=trace(2);
const data=Buffer.from(rows[1].tx.input.slice(2),'hex');
const intrinsic=21000+data.reduce((sum,x)=>sum+(x===0?4:16),0);
const cost=setter.reduce((sum,step)=>sum+step.gasCost,0);
assert.equal(cost+intrinsic,index[1].gas);
assert.equal('0x'+setter[320].stack.at(-2),state.hello[2]);
assert.equal(state.hello[2],state.hello[25]);
console.log('HelloWorld |',intrinsic,'intrinsic +',cost,'execution =',index[1].gas,'gas');
for(const n of [9,10]){
  const writes=trace(n).filter(s=>s.op==='SSTORE');
  assert.equal(writes.length,n===9?0:1);
  const pair=BigInt(state.pairs[n]);
  const x=Number(BigInt.asUintN(128,pair)), y=Number(pair>>128n);
  assert.deepEqual([x,y],[n===9?7:99,11]);
  console.log(index[n-1].action,'| SSTORE',writes.length,'| pair',x,y);
}
assert.equal(plot.length,9);
assert.equal(batches.length,27);
for(const [i,[size,a,b,c,d,e]] of plot.entries()){
  assert.equal(a-b,d);assert.equal(a-c,e);
  for(const [j,gas] of [a,b,c].entries()){
    const item=batches[i*3+j];
    assert.equal(item.size,size);
    assert.equal(item.method,['naive','cached','packed'][j]);
    assert.equal(item.deployment.contractAddress,item.receipt.to);
    assert.equal(+item.receipt.status,1);
    assert.equal(+item.receipt.gasUsed,gas);
    if(size===8)assert.equal(gas,index[10+j].gas);
  }
}
console.log('Gas profile | 27 calls checked. Gas for eight elements:',plot.find(row=>row[0]===8).slice(1,4).join(' / '));
const balances=[1000,0,0];
for(let i=13;i<=18;i++){
  if(i!==13){
    const {tx,receipt}=rows[i-1];
    const ref=rows[i+5];
    assert.equal(ref.tx.input,tx.input);
    assert.equal(ref.tx.from,tx.from);
    assert.equal(ref.receipt.status,receipt.status);
    assert.equal(tx.input.slice(0,10),'0xa9059cbb');
    const src=state.accounts.indexOf(tx.from),dst=state.accounts.indexOf('0x'+tx.input.slice(34,74));
    assert.ok(src>=0 && dst>=0);
    const amount=Number(BigInt('0x'+tx.input.slice(74)));
    assert.equal(+receipt.status,Number(balances[src]>=amount));
    assert.equal(receipt.logs.length,+receipt.status);
    if(+receipt.status){
      const event=receipt.logs[0];
      assert.equal(event.topics[1].slice(-40),tx.from.slice(2));
      assert.equal(event.topics[2].slice(-40),state.accounts[dst].slice(2));
      assert.equal(+event.data,amount);
      balances[src]-=amount;balances[dst]+=amount;
    }
  }
  assert.deepEqual(balances,state.balances.map(record=>record.history[i-13]));
  assert.equal(balances.reduce((a,b)=>a+b),1000);
  console.log('Block',i,'|',i===13?'START':index[i-1].status?'OK   ':'REVERT','| CAMP',balances.join(' / '));
}
console.log('PASS | 25 transaction records and all five plots agree with the saved evidence.');
