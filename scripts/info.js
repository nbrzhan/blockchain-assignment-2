const url='http://127.0.0.1:8754';
const rpc=async(method,params=[])=>{
 const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',method,params,id:1})});
 const data=await r.json();if(data.error)throw Error(data.error.message);return data.result;
};
async function blocks(){
 const n=Number(await rpc('eth_blockNumber')),out=[];
 for(let i=1;i<=n;i++){
  const block=await rpc('eth_getBlockByNumber',['0x'+i.toString(16),true]);
  for(const tx of block.transactions){
   const receipt=await rpc('eth_getTransactionReceipt',[tx.hash]);
   out.push({tx,receipt});
  }
 }
 return out;
}
if(require.main===module)blocks().then(a=>a.forEach(({tx,receipt:r})=>console.log(+tx.blockNumber,tx.input.length,tx.input.slice(0,10),r.contractAddress||tx.to,+r.gasUsed,+r.status)));
module.exports={rpc,blocks,url};
