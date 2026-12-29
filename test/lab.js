const assert=require("node:assert/strict");
const {ethers:e}=require("hardhat");
const mine=async tx=>(await tx).wait();
describe("AITU lab",function(){
 let a,b,c,token;
 beforeEach(async()=>{[a,b,c]=await e.getSigners();token=await e.deployContract("CampusToken")});
 it("persists a greeting, logs the writer and rejects empty input",async()=>{
   const h=await e.deployContract("HelloWorld");
   assert.equal(await h.message(),"Hello, AITU");
   const r=await mine(h.connect(b).setMessage("Astana"));
   assert.equal(await h.message(),"Astana");
   assert.equal(h.interface.parseLog(r.logs[0]).args.writer,b.address);
   await assert.rejects(h.setMessage(""),/Empty/);
   assert.equal(h.interface.hasFunction("_store"),false);
 });
 it("distinguishes a copy from an alias and exposes only the intended ABI",async()=>{
   const s=await e.deployContract("StateLab",[7,11]);
   await mine(s.copyOnly(99));assert.equal((await s.pair()).x,7n);
   await mine(s.byReference(99));assert.deepEqual(Array.from(await s.pair()),[99n,11n]);
   assert.equal(await s.probe(),15n);
   for(const f of ["inside","hidden"])assert(!s.interface.hasFunction(f));
 });
 it("keeps the same slot positions for different constructor arguments",async()=>{
   for(const [x,y] of [[7n,11n],[17n,23n]]){
     const s=await e.deployContract("StateLab",[x,y]);
     assert.equal(BigInt(await e.provider.getStorage(s.target,0)),x+(y<<128n));
   }
 });
 for(const f of ["naive","cached","packed"]) it(f+" appends empty, nonempty and boundary data",async()=>{
   const a=await e.deployContract("ArrayLab");
   const all=[0n,1n,e.MaxUint256,4n,5n];
   for(const values of [[],all.slice(0,2),[],all.slice(2)])await mine(a[f](values));
   assert.equal(await a.length(),5n);
   for(const [i,v] of all.entries())assert.equal(await a.values(i),v);
 });
 it("conserves 1,000 units through three transfers and a self-transfer",async()=>{
   for(const [s,d,v] of [[a,b,120],[a,c,70],[b,c,20],[a,a,9]])await mine(token.connect(s).transfer(d.address,v));
   const sum=await Promise.all([a,b,c].map(s=>token.balanceOf(s.address)));
   assert.deepEqual(sum,[810n,100n,90n]);assert.equal(sum.reduce((x,y)=>x+y),await token.totalSupply());
 });
 it("rejects invalid recipients and overspending",async()=>{
   await assert.rejects(token.transfer(e.ZeroAddress,1),/ZeroAddress/);
   await assert.rejects(token.transfer(b.address,1001),/InsufficientBalance/);
   assert.equal(await token.balanceOf(a.address),1000n);
 });
 it("supports approval and prevents overspending an allowance",async()=>{
   await mine(token.approve(b.address,40));await mine(token.connect(b).transferFrom(a.address,c.address,25));
   await assert.rejects(token.connect(b).transferFrom(a.address,c.address,16),/InsufficientAllowance/);
   assert.equal(await token.allowance(a.address,b.address),15n);
   assert.equal(await token.balanceOf(c.address),25n);
 });
 it("restores allowance on failed debit and emits a zero-value transfer",async()=>{
   await mine(token.approve(b.address,2000));
   await assert.rejects(token.connect(b).transferFrom(a.address,c.address,1001),/InsufficientBalance/);
   assert.equal(await token.allowance(a.address,b.address),2000n);
   assert.equal((await mine(token.transfer(c.address,0))).logs.length,1);
 });
 it("compares the same first transfer with the reference library",async()=>{
   const ref=await e.deployContract("Reference");
   for(const t of [ref,token]){await mine(t.transfer(b.address,120));assert.equal(await t.balanceOf(b.address),120n)}
 });
});
