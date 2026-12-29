const ganache = require("ganache");
const server = ganache.server({
  chain: { chainId: 1337, networkId: 1337, hardfork: "shanghai" },
  wallet: { deterministic: true, totalAccounts: 6 },
  logging: { quiet: true }
});
server.listen(8754,"127.0.0.1").then(async()=>{
 console.log("Ganache 7.9.2 | Shanghai | http://127.0.0.1:8754 | local test accounts only");
 console.log(await server.provider.request({method:"eth_accounts",params:[]}));
}).catch(e=>console.error(e.message));
