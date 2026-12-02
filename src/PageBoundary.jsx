import React from 'react';
export function PageLoading(){return <section className="panel" role="status" aria-live="polite"><p>Loading view…</p></section>;}
export class PageBoundary extends React.Component {
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?<section className="panel" role="alert"><h2>This view could not load.</h2><p>Check your connection and reload the page. Saved activity stays in this browser; reconcile any pending operation before submitting again.</p><button className="secondary" onClick={()=>location.reload()}>Reload page</button></section>:this.props.children;}
}
