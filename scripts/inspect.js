const {rpc,blocks,url}=require('./info');
(async()=>{
 console.log(await rpc('web3_clientVersion'),url);
 console.log('Chain ID',+await rpc('eth_chainId'),'| last block',+await rpc('eth_blockNumber'));
 console.log('Block  Target                                      Gas    Result   Method ID');
 for(const {tx,receipt:r} of await blocks()){
  console.log(String(+tx.blockNumber).padStart(4), ' ',r.contractAddress||tx.to,String(+r.gasUsed).padStart(6),' ',+r.status?'OK    ':'REVERT',tx.to?tx.input.slice(0,10):'deploy');
 }
})().catch(error=>{console.error(error.message);process.exitCode=1});
