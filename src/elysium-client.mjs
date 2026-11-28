import {createPublicClient,http} from 'viem';
import {RPC} from './registry.mjs';
// One read transport coalesces concurrent research/account calls. Retries are
// restricted to this server-side read-only client; wallet sends never retry.
export const elysiumClient=createPublicClient({transport:http(RPC,{timeout:14000,retryCount:2,retryDelay:1500,batch:{wait:50}})});
