'use strict';
(async()=>{
 const {account,builds}=await (await fetch('/build.json')).json();
 const $=id=>document.getElementById(id);
 const wallet=window.ethereum?.providers?.find(p=>p.isMetaMask)||window.ethereum;
 const rpc=(method,...params)=>wallet.request({method,params});
 const state=msg=>$('state').textContent=msg;
 const must=(yes,message)=>{if(!yes)throw Error(message)};
 $('addr').textContent=account;
 const key='aitu:11155111:'+account;
 const hashes=JSON.parse(localStorage.getItem(key)||'{}');
 const names={c:'PracticeCounter',w:'PracticeCounter',t:'CampusToken'};
 const controls={c:'counter',w:'write',t:'token'};
 const counter=new ethers.Interface(builds.PracticeCounter.abi);
 const callData=counter.encodeFunctionData('add',[2]);
 const records={};
 let busy=false;
 async function guard(){
   must(wallet?.isMetaMask,'Откройте эту страницу в Chrome с расширением MetaMask.');
   must(BigInt(await rpc('eth_chainId'))===11155111n,'Выберите Ethereum Sepolia (11155111) в MetaMask.');
   const [who]=await rpc('eth_accounts');
   must(who && ethers.getAddress(who)===account,'Выберите учебный аккаунт и подключите MetaMask.');
 }
 function expectedBytecode(name){
   const a=builds[name];
   const code=ethers.getBytes(a.deployedBytecode);
   const v=name==='PracticeCounter'?BigInt(account):1000n;
   for(const {start,length} of a.refs) code.set(ethers.getBytes(ethers.toBeHex(v,length)),start);
   return ethers.hexlify(code);
 }
 function anchor(id,path,text){
   const a=document.createElement('a');
   a.href='https://sepolia.etherscan.io/'+path;
   a.rel='noopener noreferrer';a.target='_blank';a.textContent=text;$(id).append(a);
 }
 async function read(name,address,fn,params=[]){
   const abi=new ethers.Interface(builds[name].abi);
   const out=await rpc('eth_call',{to:address,data:abi.encodeFunctionData(fn,params)},'latest');
   return abi.decodeFunctionResult(fn,out)[0];
 }
 function dataFor(id){
   return id==='w'?{to:records.c.address,data:callData}:{data:builds[names[id]].bytecode};
 }
 // Read-only receipt check for the single-call envelope used by MetaMask on Sepolia.
 function matchesCall(tx,expected){
   if(ethers.getAddress(tx.to)===expected.to && tx.input===expected.data)return true;
   if(+tx.type!==4 || ethers.getAddress(tx.to)!=='0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3')return false;
   const manager=new ethers.Interface(['function redeemDelegations(bytes[],bytes32[],bytes[])']);
   const [contexts,modes,calls]=manager.decodeFunctionData('redeemDelegations',tx.input);
   return contexts.length===1 && modes.length===1 && modes[0]===ethers.ZeroHash &&
     calls.length===1 && calls[0]===ethers.concat([expected.to,ethers.ZeroHash,expected.data]);
 }
 async function inspect(id){
   const name=names[id], hash=hashes[id];
   must(ethers.isHexString(hash,32),'Неверный хеш');
   const r=await rpc('eth_getTransactionReceipt',hash);
   if(!r)return false;
   const tx=await rpc('eth_getTransactionByHash',hash);
   const expected=dataFor(id);
   must(tx && BigInt(tx.value)===0n && ethers.getAddress(tx.from)===account &&
    (id==='w'?matchesCall(tx,expected):tx.to===null && tx.input===expected.data),'Поля транзакции не совпадают.');
   must(+r.status===1,'Транзакция отклонена. Проверьте её в Etherscan.');
   const address=ethers.getAddress(id==='w'?expected.to:r.contractAddress);
   must(await rpc('eth_getCode',address,'latest')===expectedBytecode(name),'Байткод контракта не совпадает.');
   if(id==='w'){
     const ev=r.logs.find(l=>ethers.getAddress(l.address)===address && l.topics[0]===counter.getEvent('CountChanged').topicHash);
     must(ev,'Нет события CountChanged.');
     const parsed=counter.parseLog(ev);
     must(parsed.args.editor===account && parsed.args.newCount===2n,'Ошибка данных события.');
   } else if(id==='c'){
     must(await read(name,address,'owner')===account,'Владелец не совпадает.');
   } else {
     must(await read(name,address,'totalSupply')===1000n && await read(name,address,'balanceOf',[account])===1000n,'Ошибка выпуска.');
   }
   records[id]={name,address,hash,block:+r.blockNumber,gasUsed:+r.gasUsed,receipt:r};
   $(id).textContent='Блок '+records[id].block+' · '+records[id].gasUsed+' gas · ';
   anchor(id,'tx/'+hash,'Квитанция');
   if(id!=='w')anchor(id,'address/'+address+'#code',address);
   return true;
 }
 function lock(){for(const b of Object.values(controls))$(b).disabled=true;$('save').disabled=true}
 async function refresh(){
   lock();await guard();
   for(const id of ['c','w','t']){
     if(!hashes[id])break;
     if(!await inspect(id)){
       $(id).textContent='';anchor(id,'tx/'+hashes[id],'Ожидается подтверждение');
       state('Транзакция отправлена. Проверяю квитанцию…');
       setTimeout(()=>run(refresh),6000);return;
     }
   }
   const count=records.c?await read(names.c,records.c.address,'count'):null;
   const balance=ethers.formatEther(await rpc('eth_getBalance',account,'latest'));
   await guard();
   const next=['c','w','t'].find(id=>!hashes[id]);
   if(next==='w')must(count===0n,'Счётчик уже изменён. Повторная запись заблокирована.');
   if(records.w)must(count===2n,'Получено другое значение count.');
   if(next)$(controls[next]).disabled=false;
   else $('save').disabled=false;
   state('Sepolia · '+balance+' тестовых ETH'+(count!==null?' · count = '+count:'')+(next?'':' · Все три квитанции проверены.'));
 }
 async function send(id){
   await guard();
   must(!hashes[id]&&!JSON.parse(localStorage.getItem(key)||'{}')[id],'Уже отправлено.');
   if(id==='w'){
     must(await rpc('eth_getCode',records.c.address,'latest')===expectedBytecode(names.c),'Неизвестный контракт.');
     must(await read(names.c,records.c.address,'count')===0n,'Запись уже выполнена.');
   }
   const tx={from:account,value:'0x0',...dataFor(id)};
   const gas=BigInt(await rpc('eth_estimateGas',tx));
   const ceiling={c:3000000n,w:600000n,t:8500000n}[id];
   must(gas>0n && gas<=ceiling,'Оценка '+gas+' gas выходит за пределы проверки '+ceiling+'.');
   const limit=(gas*115n+99n)/100n;
   const block=await rpc('eth_getBlockByNumber','latest',false);
   const tip=500000000n;
   const price=BigInt(block.baseFeePerGas)*2n+tip;
   const worst=limit*price;
   must(worst<=10000000000000000n && worst<=BigInt(await rpc('eth_getBalance',account,'latest')),
     'Максимальная комиссия '+ethers.formatEther(worst)+' Sepolia ETH. Проверьте баланс и цену газа.');
   tx.gas=ethers.toQuantity(limit);
   tx.maxFeePerGas=ethers.toQuantity(price);
   tx.maxPriorityFeePerGas=ethers.toQuantity(tip);
   $(id).textContent='Оценка '+gas+' gas · лимит '+limit+' · верхняя граница комиссии '+ethers.formatEther(worst)+' Sepolia ETH';
   await guard();state('Проверьте сеть, аккаунт и комиссию в MetaMask.');
   const hash=await rpc('eth_sendTransaction',{...tx,chainId:'0xaa36a7'});
   must(ethers.isHexString(hash,32),'Не получен хеш.');
   hashes[id]=hash;localStorage.setItem(key,JSON.stringify(hashes));
   await refresh();
 }
 async function run(fn){
   if(busy)return;
   busy=true;lock();
   try{await fn()}catch(e){lock();state(e.message+' После исправления нажмите «Проверить статус».')}
   finally{busy=false}
 }
 $('connect').onclick=()=>run(async()=>{
   must(wallet?.isMetaMask,'Выберите Chrome с MetaMask.');
   await rpc('eth_requestAccounts');
   if(BigInt(await rpc('eth_chainId'))!==11155111n)await rpc('wallet_switchEthereumChain',{chainId:'0xaa36a7'});
   await refresh();
 });
 $('refresh').onclick=()=>run(refresh);
 for(const [id,b] of Object.entries(controls))$(b).onclick=()=>run(()=>send(id));
 $('save').onclick=()=>{
   const a=document.createElement('a');
   a.href=URL.createObjectURL(new Blob([JSON.stringify({chainId:11155111,account,records},null,2)],{type:'application/json'}));
   a.download='Sepolia-evidence.json';a.click();
 };
 for(const event of ['accountsChanged','chainChanged'])wallet?.on(event,()=>{lock();if(!busy)run(refresh)});
 if(wallet)await run(refresh);
})();
