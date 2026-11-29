// Bounded retries for read-only RPCs. Wallet signatures and broadcasts never use this transport.
export function isContractRevert(error){
 for(let e=error;e;e=e.cause)if(['ContractFunctionRevertedError','ExecutionRevertedError'].includes(e.name)||e.code===3||/execution reverted/i.test(e.details||e.shortMessage||e.message||''))return true;
 return false;
}
export function retryableReadError(error){
 if(isContractRevert(error))return false;
 for(let e=error;e;e=e.cause){
  if(e.status===429||e.status===502||e.status===503||e.status===504||['TimeoutError','HttpRequestError'].includes(e.name)&&!e.status)return true;
  if(/rate.?limit|too many requests|temporarily unavailable|fetch failed|ECONNRESET|ETIMEDOUT|missing response for request/i.test([e.details,e.shortMessage,e.message].filter(Boolean).join(' ')))return true;
 }
 return false;
}
export function readOnlyTransport(base,{attempts=4,delay=700,concurrency=4,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
 return config=>{
  const transport=base({...config,retryCount:0}),pending=new Map(),queue=[];let active=0;
  const acquire=()=>active<concurrency?(active++,Promise.resolve()):new Promise((resolve,reject)=>{if(queue.length>=128)reject(Error('Elysium reads are busy. Try again shortly.'));else queue.push(resolve);});
  const release=()=>{const next=queue.shift();if(next)next();else active--;};
  const reads=new Set(['eth_call','eth_chainId','eth_blockNumber','eth_getCode','eth_getBalance','eth_getTransactionCount','eth_estimateGas','eth_getTransactionByHash','eth_getTransactionReceipt','eth_getBlockByNumber','eth_getBlockByHash','eth_getLogs','eth_feeHistory','eth_gasPrice','eth_maxPriorityFeePerGas']);
  return {...transport,request(args,options){
   if(!reads.has(args.method))return Promise.reject(Error('Only read-only RPC methods are permitted'));
   const key=options?.signal?null:JSON.stringify(args);if(key&&pending.has(key))return pending.get(key);
   const task=(async()=>{await acquire();try{for(let n=0;;n++){if(options?.signal?.aborted)throw options.signal.reason;try{return await transport.request(args,options);}catch(e){if(n>=attempts-1||!retryableReadError(e)||options?.signal?.aborted)throw e;let pause=delay*2**n;for(let cause=e;cause;cause=cause.cause){const header=cause.headers?.get?.('Retry-After');if(header){const seconds=Number(header),ms=Number.isFinite(seconds)?seconds*1000:Date.parse(header)-Date.now();if(Number.isFinite(ms))pause=Math.max(pause,ms);}}if(pause>10000)throw e;await wait(pause);}}}finally{release();}})();
   if(!key)return task;
   const result=task.finally(()=>pending.delete(key));pending.set(key,result);return result;
  }};
 };
}
