import {useEffect,useState} from 'react';
import {routeFromHash,routeHash,workspaceRoute} from './navigation.mjs';
export function useNavigation(){
 const [route,setRoute]=useState(()=>routeFromHash(location.hash));
 useEffect(()=>{
  const read=()=>setRoute(routeFromHash(location.hash));
  addEventListener('popstate',read);addEventListener('hashchange',read);
  return()=>{removeEventListener('popstate',read);removeEventListener('hashchange',read);};
 },[]);
 function navigate(page,asset=route.asset){
  const next=workspaceRoute(page,asset);
  if(route.page===next.page&&route.asset===next.asset)return;
  history.pushState(null,'',routeHash(next.page,next.asset));setRoute(next);
 }
 return {route,navigate};
}
