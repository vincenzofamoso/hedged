import React,{createContext,useContext,useEffect,useState} from 'react';
import {isAddress} from 'viem';
const Context=createContext(null);
export function WalletSession({children}){
 const [providers,setProviders]=useState([]),[wallet,setWallet]=useState(null);
 useEffect(()=>{
  const found=new Map();
  const add=e=>{const d=e.detail;if(d?.provider?.request&&!found.has(d.info.uuid)){found.set(d.info.uuid,d);setProviders([...found.values()]);}};
  window.addEventListener('eip6963:announceProvider',add);window.dispatchEvent(new Event('eip6963:requestProvider'));
  if(window.ethereum?.request)setProviders([{info:{uuid:'injected',name:'Browser wallet'},provider:window.ethereum}]);
  return()=>window.removeEventListener('eip6963:announceProvider',add);
 },[]);
 useEffect(()=>{
  const p=wallet?.provider;if(!p)return;
  const accounts=rows=>setWallet(old=>old?.provider!==p?old:isAddress(rows?.[0])?{provider:p,address:rows[0]}:null);
  const disconnect=()=>setWallet(old=>old?.provider===p?null:old);
  p.on?.('accountsChanged',accounts);p.on?.('disconnect',disconnect);
  return()=>{p.removeListener?.('accountsChanged',accounts);p.removeListener?.('disconnect',disconnect);};
 },[wallet?.provider]);
 async function connect(p){const rows=await p.request({method:'eth_requestAccounts'});if(!isAddress(rows?.[0]))throw Error('No wallet account selected');setWallet({provider:p,address:rows[0]});return rows[0];}
 return <Context.Provider value={{providers,provider:wallet?.provider??null,address:wallet?.address??'',connect,disconnect:()=>setWallet(null)}}>{children}</Context.Provider>;
}
export const useWallet=()=>useContext(Context);
