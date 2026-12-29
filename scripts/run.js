// Default mode runs the captured bytecode on a disposable, in-process chain.
const {Interface,AbiCoder,id,keccak256,toQuantity}=require('ethers');
const fs=require('fs'),assert=require('node:assert/strict');
const live=require('./info');
const capture=process.argv.includes('--capture');
const provider=capture?null:require('ganache').provider({
  chain:{chainId:1337,networkId:1337,hardfork:'shanghai'},
  wallet:{deterministic:true,totalAccounts:6},logging:{quiet:true}});
const rpc=capture?live.rpc:(method,params=[])=>provider.request({method,params});
const save=(name,data)=>fs.writeFileSync('logs/'+name+'.json',JSON.stringify(data,null,2)+'\n');
const token=new Interface(['function transfer(address,uint256) returns (bool)','function balanceOf(address) view returns(uint256)']);
const get=(address,slot,n)=>rpc('eth_getStorageAt',[address,slot,toQuantity(n)]);
async function send(from,to,data,gas='0x300000'){
 const hash=await rpc('eth_sendTransaction',[{from,...(to?{to}:{}),data,gas}]);
 return rpc('eth_getTransactionReceipt',[hash]);
}
async function main(){
 const [a,b,c]=await rpc('eth_accounts');
 const version=await rpc('web3_clientVersion');
 console.log(version,'| chain',Number(await rpc('eth_chainId')));
 assert.match(version,/Ganache/i);assert.equal(Number(await rpc('eth_chainId')),1337);
 assert.equal(a.toLowerCase(),'0x90f8bf6a479f320ead074411a4b0e7944ea8c9c1');
 if(!capture){
   const saved=require('../logs/transactions.json');
   for(const {tx,receipt} of saved){
     const r=await send(tx.from,tx.to,tx.input,tx.gas);
     assert.equal(r.status,receipt.status);
     assert.equal(+r.gasUsed,+receipt.gasUsed);
     assert.equal(r.contractAddress,receipt.contractAddress);
     assert.deepEqual(r.logs.map(l=>[l.address,l.data,l.topics]),receipt.logs.map(l=>[l.address,l.data,l.topics]));
   }
   console.log('Replayed',saved.length,'transactions. Status, gas, deployment addresses and logs match.');
 }else{
   const first=await live.blocks();
   assert([15,25].includes(first.length),'Start with the 15 Remix transactions or completed snapshot');
   if(first.length===15){
    const move=(to,n)=>token.encodeFunctionData('transfer',[to,n]);
    assert.equal(first[14].tx.input,move(c,70));
    const target=first[2].receipt.contractAddress;
    const cases=[[a,b,120],[a,c,70],[b,c,20],[a,b,1001],[a,a,9]];
    for(const [from,to,n] of cases.slice(2))await send(from,target,move(to,n));
    const ref=await send(a,null,require('../artifacts/contracts/Reference.sol/Reference.json').bytecode);
    for(const [from,to,n] of cases)await send(from,ref.contractAddress,move(to,n));
    await send(a,first[0].receipt.contractAddress,id('message()').slice(0,10));
   }
 }
 const records=capture?await live.blocks():require('../logs/transactions.json');
 assert.equal(records.length,25);
 const address=i=>records[i-1].receipt.contractAddress;
 const names=['HelloWorld','setMessage','CampusToken','ArrayLab A','ArrayLab B','ArrayLab C','StateLab I','StateLab II','copyOnly','byReference','naive','cached','packed','A to B 120','A to C 70','B to C 20','A to B 1001','A to A 9','Reference','OZ A to B 120','OZ A to C 70','OZ B to C 20','OZ A to B 1001','OZ A to A 9','message as tx'];
 const summary=records.map(({tx,receipt:r},i)=>({block:+tx.blockNumber,action:names[i],gas:+r.gasUsed,status:+r.status,address:r.contractAddress||tx.to,hash:tx.hash}));
 if(capture){
   save('transactions',records);save('summary',summary);
   fs.writeFileSync('logs/deployments.csv','block,action,gas,status,address,hash\n'+summary.filter(o=>records[o.block-1].receipt.contractAddress).map(o=>Object.values(o).join(',')).join('\n')+'\n');
 }
 for(const s of summary){
   assert.equal(s.status,[17,23].includes(s.block)?0:1);
   console.log(String(s.block).padStart(2),s.action.padEnd(16),String(s.gas).padStart(7),s.status?' OK ':'FAIL',s.hash.slice(0,18));
 }
 const state={version,accounts:[a,b,c],pairs:{},hello:{},balances:[],arrays:[]};
 for(const i of [7,9,10])state.pairs[i]=await get(address(7),'0x0',i);
 state.pairs[8]=await get(address(8),'0x0',8);
 for(const i of [1,2,25])state.hello[i]=await get(address(1),'0x0',i);
 assert.equal(state.pairs[7],state.pairs[9]);assert.equal(BigInt(state.pairs[10]),99n+(11n<<128n));
 assert.equal(state.hello[2],state.hello[25]);
 const abi=AbiCoder.defaultAbiCoder(),base=BigInt(keccak256(abi.encode(['uint256'],[0])));
 for(const i of [4,5,6]){
   assert.equal(+await get(address(i),'0x0',25),8);
   const values=await Promise.all(Array.from({length:8},(_,j)=>get(address(i),toQuantity(base+BigInt(j)),25).then(Number)));
   assert.deepEqual(values,[1,2,3,4,5,6,7,8]);state.arrays.push(values);
 }
 for(const owner of [a,b,c]){
   const slot=keccak256(abi.encode(['address','uint256'],[owner,0]));
   const history=[];
   for(let n=13;n<=18;n++)history.push(Number(await get(address(3),slot,n))||0);
   for(const i of [3,19])assert.equal(Number(await rpc('eth_call',[{to:address(i),data:token.encodeFunctionData('balanceOf',[owner])},'latest'])),history.at(-1));
   state.balances.push({owner,slot,history});
 }
 assert.deepEqual(state.balances.map(x=>x.history.at(-1)),[810,100,90]);
 console.log('State verified. Supply 1000 = 810 + 100 + 90. All three arrays match.');
 if(capture){
   save('state',state);const stats={};
   for(const i of [2,9,10,11,12,13,14,17,18,25]){
     const trace=await rpc('debug_traceTransaction',[summary[i-1].hash,{}]);
     fs.writeFileSync('logs/trace-'+i+'.json.gz',require('zlib').gzipSync(JSON.stringify(trace)));
     const ops={};for(const {op,gasCost} of trace.structLogs){
       const row=ops[op]??={count:0,gas:0};row.count++;row.gas+=gasCost;
     }stats[i]=ops;
   }save('opcodes',stats);
 }
}
main().catch(err=>{console.error(err);process.exitCode=1}).finally(async()=>{if(provider)await provider.disconnect()});
