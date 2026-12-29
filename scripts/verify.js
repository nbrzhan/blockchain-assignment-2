// Public source verification on Ethereum Sepolia, after checking the creation transaction.
// The Etherscan API key stays in the process environment.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {build}=require('./deploy');
const {ethers}=require('ethers');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function main(){
  const data=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  const {records,account}=data;
  assert.equal(data.chainId,11155111);
  const builds=await build();
  const key=process.env.ETHERSCAN_API_KEY;
  const rpc=process.env.SEPOLIA_RPC_URL;
  if(!key||!rpc) throw Error('Set ETHERSCAN_API_KEY and SEPOLIA_RPC_URL privately or use the Etherscan web form.');
  const provider=new ethers.JsonRpcProvider(rpc);
  assert.equal((await provider.getNetwork()).chainId,11155111n);
  const api=async(action,fields,post=false)=>{
    const params=new URLSearchParams({chainid:'11155111',module:'contract',action,apikey:key});
    const options={signal:AbortSignal.timeout(30000)};
    if(post)Object.assign(options,{method:'POST',body:new URLSearchParams(fields)});
    else for(const [k,v] of Object.entries(fields))params.set(k,v);
    const response=await fetch('https://api.etherscan.io/v2/api?'+params,options);
    if(!response.ok)throw Error('Etherscan HTTP '+response.status);
    return response.json();
  };
  for(const [id,name] of [['c','PracticeCounter'],['t','CampusToken']]){
    const r=records[id], spec=builds[name];
    const tx=await provider.getTransaction(r.hash);
    const receipt=await provider.getTransactionReceipt(r.hash);
    assert.ok(tx && tx.to===null && tx.value===0n && tx.data===spec.bytecode);
    assert.equal(tx.from,ethers.getAddress(account));
    assert.equal(receipt.status,1);
    assert.equal(receipt.contractAddress,ethers.getAddress(r.address));
    const query=()=>api('getsourcecode',{address:r.address});
    let result=await query();
    if(result.status!=='1')throw Error('Source lookup failed. Check API quota and key.');
    if(!result.result[0].SourceCode){
      const job=await api('verifysourcecode',{sourceCode:fs.readFileSync('verification/'+name+'.json','utf8'),
        codeformat:'solidity-standard-json-input',contractaddress:r.address,contractname:spec.fq,
        compilerversion:spec.compiler,optimizationUsed:'0',runs:'200',licenseType:'3'},true);
      if(job.status!=='1') throw Error('Etherscan declined submission. Check indexing and compiler selection.');
      for(let i=0;i<16;i++){
        await wait(5000);
        const status=await api('checkverifystatus',{guid:job.result});
        if(status.status==='1')break;
        if(!/pending/i.test(status.result))throw Error('Source verification failed on Etherscan.');
      }
      await wait(1500);
      result=await query();
    }
    const record=result.result[0];
    assert.equal(record.ContractName,name);
    assert.equal(record.CompilerVersion,spec.compiler);
    const raw=record.SourceCode;
    const uploaded=JSON.parse(raw.startsWith('{{')?raw.slice(1,-1):raw);
    assert.equal(uploaded.sources[spec.sourceName].content,fs.readFileSync(spec.sourceName,'utf8'));
    console.log('Verified source matches',name,'https://sepolia.etherscan.io/address/'+r.address+'#code');
  }
  provider.destroy();
}
main().catch(err=>{
  console.error('Verification incomplete.',err.code==='ERR_ASSERTION'?'Evidence mismatch.':err.message.split('?')[0].slice(0,96).replaceAll(process.env.ETHERSCAN_API_KEY||'__EMPTY__','[redacted]'));
  process.exitCode=1;
});
