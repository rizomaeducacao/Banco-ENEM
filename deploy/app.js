// cPanel/Passenger procura app.js. A implementação é um módulo ESM.
import("./server.mjs").then(m=>m.start()).catch(e=>{console.error(e.message);process.exitCode=1});
