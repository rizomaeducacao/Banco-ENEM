#!/usr/bin/env node
// Node 22+. Use the same read-only methods and public data as the hosted API.
import {createInterface} from 'node:readline';
import {rpc} from './v2-worker.js';
for await (const line of createInterface({input:process.stdin,crlfDelay:Infinity})){
 try{const out=await rpc(JSON.parse(line));if(out)process.stdout.write(JSON.stringify(out)+'\n')}
 catch{process.stdout.write(JSON.stringify({jsonrpc:'2.0',id:null,error:{code:-32700,message:'JSON inválido'}})+'\n')}
}
