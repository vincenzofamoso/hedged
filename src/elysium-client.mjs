import {createPublicClient,http} from 'viem';
import {RPC} from './registry.mjs';
import {readOnlyTransport} from './rpc-read.mjs';
// Coalesce identical in-flight reads and bound concurrent work. JSON-RPC rate-limit
// errors can arrive with HTTP 200; handle those explicitly without retrying reverts.
export const elysiumClient=createPublicClient({transport:readOnlyTransport(http(RPC,{timeout:5000,retryCount:0,batch:{wait:50,batchSize:4}}))});
