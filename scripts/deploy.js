// Generate exact compiler inputs, then serve the browser signer on loopback only.
const {artifacts} = require('hardhat');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const config = {PracticeCounter:'solc-week3',CampusToken:'solc'};
async function build(){
  const builds={};
  for (const [name,moduleName] of Object.entries(config)){
    const a=await artifacts.readArtifact(name);
    const fq=a.sourceName+':'+name;
    const b=await artifacts.getBuildInfo(fq);
    const input={...b.input,sources:{[a.sourceName]:b.input.sources[a.sourceName]}};
    const solc=require(moduleName);
    assert.equal(solc.version(),b.solcLongVersion);
    const out=JSON.parse(solc.compile(JSON.stringify(input))).contracts[a.sourceName][name];
    assert.equal('0x'+out.evm.bytecode.object,a.bytecode);
    assert.equal('0x'+out.evm.deployedBytecode.object,a.deployedBytecode);
    const compiler='v'+solc.version().split('.Emscripten')[0];
    fs.mkdirSync('verification',{recursive:true});
    fs.writeFileSync('verification/'+name+'.json',JSON.stringify(input,null,2)+'\n');
    builds[name]={...a,refs:Object.values(out.evm.deployedBytecode.immutableReferences).flat(),compiler,fq};
    console.log('Exact creation and runtime match',fq,compiler);
  }
  return builds;
}
async function serve(){
  const builds=await build();
  if(process.argv.includes('--build-only')) return;
  const account=require("ethers").getAddress(process.env.COURSE_ADDRESS);

  const files={
    '/':['text/html',fs.readFileSync('sepolia/index.html')],
    '/wallet.js':['text/javascript',fs.readFileSync('sepolia/wallet.js')],
    '/ethers.js':['text/javascript',fs.readFileSync(path.join(path.dirname(require.resolve('ethers')),'../dist/ethers.umd.min.js'))],
    '/build.json':['application/json',JSON.stringify({account,builds})]
  };
  const port=41739;
  http.createServer((req,res)=>{
    if (req.headers.host!=='127.0.0.1:'+port || req.method!=='GET' || !Object.hasOwn(files,req.url))
      return res.writeHead(404).end();
    const [type,data]=files[req.url];
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
      'X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff',
      'Content-Security-Policy':"default-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
    res.end(data);
  }).listen(port,'127.0.0.1',()=>console.log('Sepolia only | http://127.0.0.1:'+port));
}
module.exports={build};
if(require.main===module)serve().catch(e=>{console.error(e.message);process.exitCode=1});
