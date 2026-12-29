const assert = require("node:assert/strict");
const {ethers} = require("hardhat");

async function expectError(action, contract, errorName) {
  const selector=contract.interface.getError(errorName).selector;
  await assert.rejects(action, err => err.data === selector,
    "Expected custom error "+errorName);
}

describe("Week 3 / PracticeCounter", function () {
  let counter, owner, guest;
  beforeEach(async function () {
    [owner,guest]=await ethers.getSigners();
    counter=await ethers.deployContract("PracticeCounter");
    await counter.waitForDeployment();
    assert.equal(await counter.owner(),owner.address);
    assert.equal(await counter.count(),0n);
  });

  it("records 0 to 2 to 5, then rejects zero and a non-owner without changing state",async function(){
    for(const [input,expected] of [[2,2n],[3,5n]]){
      const receipt=await (await counter.add(input)).wait();
      const log=counter.interface.parseLog(receipt.logs[0]);
      assert.equal(log.name,"CountChanged");
      assert.equal(log.args.editor,owner.address);
      assert.equal(log.args.newCount,expected);
      assert.equal(await counter.count(),expected);
    }
    await expectError(counter.add(0),counter,"InvalidAmount");
    assert.equal(await counter.count(),5n);
    await expectError(counter.connect(guest).add(1),counter,"NotOwner");
    assert.equal(await counter.connect(guest).count(),5n);
  });
  it("accepts both endpoints and rejects 6 before writing",async function(){
    await (await counter.add(1)).wait();
    await (await counter.add(5)).wait();
    await expectError(counter.add(6),counter,"InvalidAmount");
    assert.equal(await counter.count(),6n);
  });
  it("checks ownership before checking amount",async function(){
    await expectError(counter.connect(guest).add(0),counter,"NotOwner");
    assert.equal(await counter.count(),0n);
  });
});

describe("Week 3 / SeatRequests", function(){
  it("prevents duplicate and excess reservations, then releases the last seat",async function(){
    const [student,other]=await ethers.getSigners();
    const seats=await ethers.deployContract("SeatRequests",[1]);
    const receipt=await (await seats.reserve()).wait();
    assert.deepEqual(Array.from(seats.interface.parseLog(receipt.logs[0]).args),[student.address,true,1n]);
    await expectError(seats.reserve(),seats,"AlreadyReserved");
    await expectError(seats.connect(other).reserve(),seats,"NoSeatsLeft");
    assert.equal(await seats.reserved(),1n);
    await (await seats.cancel()).wait();
    await expectError(seats.cancel(),seats,"MissingReservation");
    await (await seats.connect(other).reserve()).wait();
    assert.equal(await seats.hasSeat(student.address),false);
    assert.equal(await seats.hasSeat(other.address),true);
    assert.equal(await seats.reserved(),1n);
  });
});
