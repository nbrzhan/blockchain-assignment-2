const { ethers, network } = require('hardhat');
const assert = require('node:assert/strict');
async function main(){
  assert.equal(network.name,'hardhat');
  const [owner,guest]=await ethers.getSigners();
  const counter=await ethers.deployContract('PracticeCounter');
  await counter.waitForDeployment();
  console.log('Hardhat local | Cancun |',counter.target);
  assert.equal(await counter.owner(),owner.address);
  console.log('owner',owner.address,'guest',guest.address);
  for(const [who,input,expected,final] of [[owner,2,'CountChanged',2],[owner,3,'CountChanged',5],
    [owner,0,'InvalidAmount',5],[guest,1,'NotOwner',5]]){
    const before=await counter.count();
    let outcome;
    try{
      const receipt=await (await counter.connect(who).add(input)).wait();
      const event=counter.interface.parseLog(receipt.logs[0]);
      outcome=event.name;
      assert.equal(event.args.editor,owner.address);
      assert.equal(event.args.newCount,BigInt(final));
    }catch(err){
      if (!err.data) throw err;
      outcome=counter.interface.parseError(err.data).name;
    }
    assert.equal(outcome,expected);
    const after=await counter.connect(guest).count();
    assert.equal(after,BigInt(final));
    console.log(who===owner?'owner':'guest','add('+input+')',String(before),'->',String(after),outcome);
  }
  const token=await ethers.deployContract('CampusToken');
  await token.waitForDeployment();
  await (await token.transfer(guest.address,120)).wait();
  await assert.rejects(token.transfer(guest.address,1001),/InsufficientBalance/);
  assert.equal(await token.balanceOf(owner.address),880n);
  assert.equal(await token.balanceOf(guest.address),120n);
  console.log('CAMP | 120 transferred, 1001 rejected | 880 + 120 = 1000');
}
main().catch(e=>{console.error(e);process.exitCode=1});
