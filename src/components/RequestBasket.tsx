"use client";
import { useEffect, useRef, useSyncExternalStore, Suspense } from "react";
import { usePathname } from "next/navigation";
import ContactForm from "@/components/ContactForm";
import type { RequestCake } from "@/lib/request-basket";
import { MAX_REQUEST_ITEMS, blankCake as blank, requestBasket } from "@/lib/request-basket-store";
export default function RequestBasket({cakes,occasions,sizes,flavors}:{cakes:{name:string}[];occasions:{id:string;name:string}[];sizes:string[];flavors:string[]}) {
 const dialog=useRef<HTMLDialogElement>(null);
 const trigger=useRef<HTMLElement|null>(null);
 // The basket lives in an external store (see request-basket-store.ts).
 const {items,notice:error,opens}=useSyncExternalStore(requestBasket.subscribe,requestBasket.getSnapshot,requestBasket.getServerSnapshot);
 const setItems=requestBasket.setItems;
 const count=items.reduce((n,i)=>n+i.quantity,0);
 const pathname=usePathname();
 useEffect(()=>{if(pathname==="/quote/thank-you"){requestBasket.clear();dialog.current?.close();}},[pathname]);
 function show(cake?:RequestCake) {
  trigger.current=document.activeElement as HTMLElement;
  requestBasket.open(cake);
  dialog.current?.showModal();
  document.body.style.overflow="hidden";
 }
 // Slides the drawer back to the screen edge, then closes the dialog.
 // (Toggling a class directly avoids a React re-render for a pure animation.)
 function closePanel() {
  const d=dialog.current;
  if(!d?.open||d.classList.contains("is-closing"))return;
  d.classList.add("is-closing");
  let done=false;
  const finish=()=>{if(done)return;done=true;d.classList.remove("is-closing");d.close();};
  d.addEventListener("animationend",e=>{if(e.target===d&&!e.pseudoElement)finish();});
  window.setTimeout(finish,500); // fallback if animationend never fires
 }
 // A click whose target is the <dialog> itself, outside its box, landed on the backdrop.
 function backdropClick(e:React.MouseEvent<HTMLDialogElement>) {
  if(e.target!==e.currentTarget)return;
  const r=e.currentTarget.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closePanel();
 }
 useEffect(()=>{
  function clicked(e:MouseEvent){
   if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
   const a=(e.target as Element).closest("a");if(!a)return;
   const url=new URL(a.href,location.href);
   if(url.origin!==location.origin||url.pathname!=="/contact")return;
   if(!url.searchParams.has("cake")&&!/request|quote/i.test(a.textContent??""))return;
   e.preventDefault();e.stopPropagation();
   const cake=url.searchParams.get("cake");
   show(cake?{...blank(),cakeName:cake,size:url.searchParams.get("size")??"",flavor:url.searchParams.get("flavor")??""}:undefined);
  }
  document.addEventListener("click",clicked,true);
  const url=new URL(location.href);
  if(url.pathname==="/contact"&&(url.searchParams.has("cake")||url.searchParams.has("request"))){
   show(url.searchParams.has("cake")?{...blank(),cakeName:url.searchParams.get("cake")||"Custom Cake",size:url.searchParams.get("size")??"",flavor:url.searchParams.get("flavor")??""}:undefined);
   history.replaceState(null,"",url.pathname);
  }
  return()=>document.removeEventListener("click",clicked,true);
 },[]);
 function update(index:number,key:keyof RequestCake,value:string|number){setItems(current=>current.map((i,n)=>n===index?{...i,[key]:value}:i));}
 const cakesStep=<>
  <div className="space-y-4">{items.map((item,index)=><fieldset key={index} className="space-y-3 rounded-xl border p-4"><legend className="px-1 font-semibold">Cake {index+1}</legend>
   {([ ["cakeName","Cake type",cakes.map(c=>c.name)], ["size","Size",sizes], ["flavor","Flavor",flavors] ] as ["cakeName"|"size"|"flavor",string,string[]][]).map(([key,label,options])=><label key={key} className="block text-sm font-semibold">{label}<select value={item[key]} onChange={e=>update(index,key,e.target.value)} className="mt-1 w-full rounded-md border bg-tarto-cream p-3"><option value="">Choose {label.toLowerCase()}</option>{Array.from(new Set(["Custom Cake",...options,item[key]].filter(Boolean))).filter(v=>key==="cakeName"||v!=="Custom Cake").map(v=><option key={v}>{v}</option>)}</select></label>)}
   <label className="block text-sm font-semibold">Quantity<input type="number" min={1} max={100} step={1} value={item.quantity} onChange={e=>update(index,"quantity",Number(e.target.value))} className="mt-1 w-full rounded-md border p-3"/></label>
   <label className="block text-sm font-semibold">Words on these cakes (optional)<input maxLength={120} value={item.wording} onChange={e=>update(index,"wording",e.target.value)} className="mt-1 w-full rounded-md border p-3"/></label>
   <button type="button" onClick={()=>setItems(current=>current.filter((_,n)=>n!==index))} className="text-sm font-semibold text-tarto-red">Remove cake</button>
  </fieldset>)}</div>
  {error?<p role="alert" className="text-tarto-red">{error}</p>:null}
 </>;
 return <>
 {/* Edge tab: the drawer's handle, always at the right edge of the screen. */}
 <button type="button" onClick={()=>show()} aria-label={`Open your cake request${count?`, ${count} ${count===1?"cake":"cakes"}`:""}`} className="group fixed right-0 top-1/2 z-40 flex -translate-y-1/2 flex-col items-center gap-1.5 rounded-l-xl bg-tarto-red py-3 pl-1.5 pr-1 text-white shadow-[-6px_0_16px_-6px_rgba(0,0,0,0.35)] transition-[padding] hover:pr-2.5 focus-visible:pr-2.5 sm:gap-2 sm:rounded-l-2xl sm:py-4 sm:pl-2.5 sm:pr-2 sm:hover:pr-3.5 sm:focus-visible:pr-3.5 print:hidden">
  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-[2.5] transition group-hover:-translate-x-0.5" aria-hidden><path d="m15 6-6 6 6 6" strokeLinecap="round" strokeLinejoin="round"/></svg>
  <span className="rotate-180 text-[10px] font-bold sm:text-xs uppercase tracking-[0.15em] [writing-mode:vertical-rl]">Request</span>
  {count>0?<span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 text-[11px] font-bold text-tarto-red" aria-hidden>{count}</span>:null}
 </button>
 <dialog ref={dialog} aria-labelledby="request-title" onClick={backdropClick} onCancel={e=>{e.preventDefault();closePanel();}} onClose={()=>{document.body.style.overflow="";trigger.current?.focus();}} className="drawer fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-[calc(100%-2.75rem)] max-w-2xl overflow-visible bg-white p-0 shadow-2xl backdrop:bg-black/40">
  <div data-drawer-scroll className="h-full overflow-y-auto overscroll-contain p-5 sm:p-8">
   <div className="flex items-center justify-between gap-3"><h2 id="request-title" className="text-2xl font-bold">Your Cake Request</h2><button type="button" onClick={closePanel} aria-label="Close" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-tarto-ink/70 transition hover:bg-tarto-cream hover:text-tarto-red"><svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2" aria-hidden><path d="M6 6l12 12M18 6 6 18" strokeLinecap="round"/></svg></button></div>
   <Suspense fallback={<p>Loading form...</p>}><ContactForm cakes={cakes} occasions={occasions} sizes={sizes} flavors={flavors} basketItems={items} resetSignal={opens} cakesStep={cakesStep} onAddCake={()=>setItems(current=>[...current,blank()])} canAddCake={items.length<MAX_REQUEST_ITEMS}/></Suspense>
  </div>
  {/* Pull tab on the drawer's edge: looks like the handle you pulled it out by, and pushes it back in.
      Last in the DOM so the dialog's initial focus lands on the header, not here. */}
  <button type="button" tabIndex={-1} aria-hidden onClick={closePanel} className="group absolute right-full top-1/2 flex h-28 w-11 -translate-y-1/2 items-center justify-center gap-1 rounded-l-2xl bg-white text-tarto-red shadow-[-6px_0_16px_-6px_rgba(0,0,0,0.25)]">
   <span className="h-12 w-1 rounded-full bg-tarto-ink/15 transition group-hover:bg-tarto-red/40"/>
   <svg viewBox="0 0 24 24" className="h-4 w-4 fill-none stroke-current stroke-[2.5] transition group-hover:translate-x-0.5"><path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round"/></svg>
  </button>
 </dialog></>;
}
