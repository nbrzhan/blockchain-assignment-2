require("@nomicfoundation/hardhat-ethers");
require("hardhat-gas-reporter");
const {subtask}=require("hardhat/config");
const {TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD}=require("hardhat/builtin-tasks/task-names");
const compilers = {"0.8.26":"solc","0.8.39":"solc-week3"};
subtask(TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD).setAction(async ({solcVersion})=>{
  const moduleName=compilers[solcVersion];
  const longVersion=require(moduleName).version();
  if (!longVersion.startsWith(solcVersion+"+")) throw Error("Compiler version mismatch");
  return {compilerPath:require.resolve(moduleName+"/soljson.js"),isSolcJs:true,
          version:solcVersion,longVersion};
});
const build=(version,evmVersion)=>({version,settings:{optimizer:{enabled:false,runs:200},evmVersion}});
const lab=build("0.8.26","shanghai");
const counter=build("0.8.39","cancun");
module.exports={
  solidity:{
    compilers:[lab],
    overrides:{"contracts/week3/PracticeCounter.sol":counter,"contracts/week3/SeatRequests.sol":counter}
  },
  networks:{hardhat:{hardfork:"cancun"}},
  gasReporter:{enabled:process.env.GAS_REPORT==="1",noColors:true,outputFile:"hardhat-gas.txt"}
};
