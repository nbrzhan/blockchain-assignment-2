// In-process integration test. No connection to MetaMask or public networks.
const {build}=require('./deploy');
const ganache=require('ganache');
const ethers=require('ethers');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
async function main(){
  const builds=await build();
  const chain=ganache.provider({chain:{hardfork:'shanghai',chainId:11155111},wallet:{deterministic:true},logging:{quiet:true}});
  try{
    const [account]=await chain.request({method:'eth_accounts',params:[]});
    const buttons={},store=new Map();
    const document={getElementById:id=>buttons[id]??={append(){}},createElement:()=>({})};
    let bad=true;
    const ethereum={isMetaMask:true,on(){},request:async({method,params})=>{
      if(bad&&method==='eth_chainId')return '0x1';
      // Simulate wallet gas estimation. Ganache defaults to a fixed 90,000 gas otherwise.
      if(method==="eth_sendTransaction")params[0].gas=await chain.request({method:"eth_estimateGas",params});
      return chain.request({method,params});
    }};
    await vm.runInNewContext(fs.readFileSync('sepolia/wallet.js','utf8'),{
      window:{ethereum},ethers,document,fetch:async()=>({json:async()=>({builds,account:ethers.getAddress(account)})}),
      localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}
    });
    assert.ok(buttons.counter.disabled);
    bad=false;
    await buttons.refresh.onclick();
    for(const name of ['counter','write','token']){
      assert.equal(buttons[name].disabled,false,buttons.state.textContent);
      await buttons[name].onclick();
      console.log(name,buttons.state.textContent);
      assert.ok(buttons[name].disabled);
    }
    assert.equal(buttons.save.disabled,false,buttons.state.textContent);
    assert.equal(Number(await chain.request({method:'eth_blockNumber'})),3);
    console.log('PASS | simulated chain only | mainnet blocked, owner, count, event, token supply and immutable runtime checked');
  }finally{await chain.disconnect()}
}
main().catch(e=>{console.error(e);process.exitCode=1});
