import { sizeComparison } from './size-comparison.js';
import { adaptPlanner } from './catalogue-data.js';
import { getPlanner, getPlanners } from './api.js';
import { closedShopNotice } from './closed-shop.js';
import { startShopOpening } from './shop-opening.js';
let data = [];
let catalogueStatus = 'loading', catalogueError = '', catalogueRequest = 0;
let bookLoading = false, bookError = '', bookRequest = 0;
let catalogueClosed = false, bookClosed = false;
let shopOpening;
import { renderReader, bindReader } from './book-renderer.js';
import { spineShop, selectionCard } from './shop-shelves.js';
import { mountLiveCatalogue } from './live-catalogue.js';
const icons = {
 book: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 3v18m4-12h4m-4 4h4"/>',
 heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 list:'<path d="M3 5h18M3 12h18M3 19h18m-13-16v18"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',
 compare:'<path d="M8 3v18m8-18v18M4 7l4-4 4 4m0 10 4 4 4-4"/>',
 leaf:'<path d="M5 20C0 7 11 2 21 3c1 11-5 18-13 14M5 20 16 8"/>',
 check:'<path d="m5 12 4 4L19 6"/>'
};
const icon = (name) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function read(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}}
const stored=read('paper-room-shop',{});
const state={view:'shelves',page:0,maker:'All makers',selected:'weeks',section:0,spread:0,spinePick:'weeks',bookTab:'inside',saved:Array.isArray(stored.saved)?stored.saved.filter(id=>typeof id==='string'):[],seen:Array.isArray(stored.seen)?stored.seen.filter(id=>typeof id==='string'):[],compare:[],quiz:[],question:0,resultPage:0,comparisonRow:'Paper'};
const app=document.querySelector('#app');let toastTimer,pickupTimer=null,surpriseRun=0,renderedShelfCapacity=null;
function persist(){try{localStorage.setItem('paper-room-shop',JSON.stringify({saved:state.saved,seen:state.seen}));}catch{}}
function cover(p,extra=''){return `<span class="cover-holder ${extra}"><span class="book-cover ${['weeks','aura','biz'].includes(p.id)?'dark-cover':''}" style="--cover:${p.color};--book-height:${p.height/210*100}%;--relative-height:${p.height/210};--relative-width:${p.height/148};aspect-ratio:${p.width}/${p.height}" role="img" aria-label="Illustrated ${esc(p.name)} cover at relative ${p.width} by ${p.height} proportions"><span class="cover-brand">${esc(p.brand)}</span><strong>${p.id==='weeks'?'weeks':p.id==='cousin'?'cousin':p.id==='original'?'original':p.brand==='Sterling Ink'?'COMMON<br>PLANNER':p.id==='aura'?'MAGNET':p.brand==='Kokuyo'?'JIBUN<br>TECHO':esc(p.name)}</strong><span class="cover-year">${esc(p.edition)}</span><i></i></span></span>`;}
app.innerHTML=`<div class="shop-shell"><header><button class="wordmark" data-view="shelves" aria-label="Paper Room home"><span>paper room<span class="brand-period">.</span></span></button><span class="shop-edition">A hands-on planner guide</span><button class="bag-button" data-view="saved">Saved <b id="saved-count">0</b></button></header><main><aside class="welcome catalogue-rail"><p class="orientation-hint" role="note">Best experienced in landscape ↻</p><div class="rail-intro"><h1>Paper<br><span>playground.</span></h1><p>Explore the shelf, open a book, and find a planner that fits your days.</p></div><nav class="shop-navigation" aria-label="Explore the shop"><button data-view="shelves">${icon('book')}<span class="nav-label">Browse books</span></button><button data-view="quiz" id="start-quiz">${icon('leaf')}<span class="nav-label">Find my match</span></button><button data-view="compare">${icon('compare')}<span class="nav-label">Compare</span><span id="compare-count">0</span></button><button data-view="saved">${icon('heart')}<span class="nav-label">Saved books</span></button></nav><div class="rail-space"></div><p class="rail-colophon">Hobonichi · Kokuyo<br>Sterling Ink · Aura Estelle</p></aside><section class="shop-window" aria-label="Interactive planner shop"><div class="window-bar"><span id="scene-title"></span><button id="back-shelves" hidden>Return to shelf</button></div><div id="stage" tabindex="-1"></div></section></main><footer><span class="footer-note">Paper Room is an independent planner guide.</span><span class="footer-keys">← → Browse spines &nbsp; Enter Open</span></footer></div><div id="toast" role="status"></div>`;
const stage=document.querySelector('#stage');
function go(view){cancelPickup();if(view!=='book'){bookRequest++;bookLoading=false;bookError='';}state.view=view;render();stage.focus({preventScroll:true});}
function render(){surpriseRun++;cancelPickup();const titles={shelves:'Collection',book:'Inside the book',quiz:'Planner finder',results:'Shortlist',compare:'Comparison',saved:'Saved books'};document.querySelector('#scene-title').textContent=titles[state.view];document.querySelector('#back-shelves').hidden=state.view==='shelves';stage.className=`scene-${state.view}`;document.querySelectorAll('[data-view]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.view===state.view));b.disabled=catalogueStatus!=='ready';});if(catalogueStatus!=='ready'){renderCatalogueState();updateHUD();return;}({shelves:renderShelves,book:renderBook,quiz:renderQuiz,results:renderResults,compare:renderCompare,saved:renderSaved}[state.view])();updateHUD();if(typeof requestAnimationFrame==='function')requestAnimationFrame(drawShelfLink);}
function updateHUD(){document.querySelector('#saved-count').textContent=state.saved.length;document.querySelector('#compare-count').textContent=state.compare.length;const tips={shelves:'← → Browse · Enter Open',saved:'← → Browse · Enter Open',quiz:'1 / 2 / 3 Choose · Esc Shelf',book:'← → Turn pages · Esc Shelf',results:'Open a match to explore its pages',compare:'Choose a feature to compare'};document.querySelector('.footer-keys').textContent=stage.querySelector('.closed-storefront')?'Please come back a little later.':tips[state.view];}
function toast(message){const t=document.querySelector('#toast');t.textContent=message;t.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('visible'),3000);}
async function openBook(id) {
 const planner = data.find(p => p.id === id);
 if (!planner) return;
 const version = ++bookRequest;
 state.selected = id; state.section = 0; state.spread = 0; state.bookTab = 'inside';
 bookLoading = true; bookError = ''; bookClosed = false; go('book');
 try {
  const updated = adaptPlanner(await getPlanner(planner.apiId));
  if (version !== bookRequest) return;
  if (updated.apiId !== planner.apiId) throw new Error('The catalogue returned a different planner. Please try again.');
  data[data.findIndex(p => p.apiId === planner.apiId)] = updated;
  state.selected = updated.id;
  bookLoading = false;
  if (!state.seen.includes(updated.id)) { state.seen.push(updated.id); persist(); }
  render();
 } catch (error) {
  if (version !== bookRequest) return;
  bookLoading = false;
  bookClosed = error.status === 503;
  bookError = error.status === 404 ? 'This planner is no longer available. Return to the shelf or try again.' : error.message;
  render();
 }
}
function bindOpen(){stage.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openBook(b.dataset.open));}
function findOnShelf(id) {
 const index = data.findIndex(p => p.id === id);
 if (index < 0) return;
 state.maker = 'All makers';
 state.page = Math.floor(index / shelfCapacity());
 state.spinePick = id;
 go('shelves');
 const spine = stage.querySelector(`[data-spine="${id}"]`);
 if (!spine) return;
 spine.focus({ preventScroll: true });
 spine.classList.add('is-found');
 setTimeout(() => spine.classList.remove('is-found'), 2500);
 toast(`${data[index].name} is on the shelf`);
}
function quizPicks(){return state.quiz.length===questions.length?rankBooks().slice(0,2).map(x=>x.p.id):[];}
function shelfCapacity(){return 8;}
function renderShelves(){const batch=shelfCapacity(),books=data.filter(p=>state.maker==='All makers'||p.brand===state.maker),pageCount=Math.ceil(books.length/batch);if(state.page>=pageCount)state.page=0;renderedShelfCapacity=batch;if(!books.length){renderEmpty('No books on this shelf','Try browsing the full collection.');return;}const shown=books.slice(state.page*batch,state.page*batch+batch);if(!shown.some(p=>p.id===state.spinePick))state.spinePick=shown[0].id;const picked=shown.find(p=>p.id===state.spinePick);stage.innerHTML=`<div class="shelf-heading spine-shop-heading"><div><h2>${state.maker==='All makers'?'On the shelf':esc(state.maker)}</h2><p class="collection-meta">${esc([...new Set(books.map(p=>p.edition).filter(Boolean))].join(', ')||'Catalogue')} editions · ${books.length} books</p></div><label><span class="sr-only">Filter by maker</span><select id="maker"><option>All makers</option>${[...new Set(data.map(p=>p.brand))].sort().map(b=>`<option value="${esc(b)}" ${state.maker===b?'selected':''}>${esc(b)}</option>`).join('')}</select></label></div>${spineShop(shown,{picked,saved:state.saved,seen:state.seen,recommended:quizPicks(),collapseEmptyRow:state.maker!=='All makers'})}<div class="shelf-bottom spine-shop-bottom"><span id="spine-hint">Heights to scale · spine widths enlarged equally.</span><button class="serendipity-button" id="surprise-book">Pick one for me</button><div class="pagination" ${pageCount===1?'hidden':''}><button id="previous-shelf" ${state.page===0?'disabled':''} aria-label="Previous shelf">‹</button><span>${state.page+1} / ${pageCount}</span><button id="next-shelf" ${state.page===pageCount-1?'disabled':''} aria-label="Next shelf">›</button></div></div>`;bindSpines(shown);stage.querySelector('#maker').onchange=e=>{state.maker=e.target.value;state.page=0;render();};stage.querySelector('#previous-shelf').onclick=()=>{state.page--;render();};stage.querySelector('#next-shelf').onclick=()=>{state.page++;render();};stage.querySelector('#surprise-book').onclick=()=>surpriseBook(shown);}
function peekSpine(id){state.spinePick=id;stage.querySelectorAll('[data-spine]').forEach(b=>b.classList.toggle('is-peeking',b.dataset.spine===id));const p=data.find(p=>p.id===id);stage.querySelector('.pick-card').innerHTML=selectionCard(p,quizPicks().includes(id));stage.querySelector('#open-picked').onclick=()=>takeBook(id);drawShelfLink();}
function bindSpines(books){const buttons=[...stage.querySelectorAll('[data-spine]')];buttons.forEach((b,i)=>{b.onpointerenter=e=>{if(e.pointerType!=='touch'&&!pickupTimer)peekSpine(b.dataset.spine);};b.onfocus=()=>{if(!pickupTimer)peekSpine(b.dataset.spine);};b.onclick=()=>{peekSpine(b.dataset.spine);takeBook(b.dataset.spine);};b.ontransitionend=drawShelfLink;b.onkeydown=e=>{const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4}[e.key];if(delta===undefined)return;e.preventDefault();buttons[(i+delta+buttons.length)%buttons.length].focus({preventScroll:true});};});stage.querySelector('#open-picked').onclick=()=>takeBook(state.spinePick);}
function cancelPickup(){if(pickupTimer){clearTimeout(pickupTimer);pickupTimer=null;}stage.querySelectorAll('.book-pickup-overlay').forEach(el=>el.remove());stage.querySelectorAll('.being-picked').forEach(el=>el.classList.remove('being-picked'));}
// Landscape phones render on a 375px-tall canvas scaled to the full screen height, so it never
// scrolls and the leftover space is margin on the left and right (see phone-scene.css).
const FIT_H=375,FIT_MAX_W=720,fitQuery=matchMedia('(max-width: 950px) and (orientation: landscape) and (max-height: 500px)');
function fitLandscape(){const root=document.documentElement;if(!fitQuery.matches){root.style.removeProperty('--fit');root.style.removeProperty('--fit-w');return;}const scale=innerHeight/FIT_H;if(scale<=0)return;root.style.setProperty('--fit',scale.toFixed(4));root.style.setProperty('--fit-w',`${Math.min(innerWidth/scale,FIT_MAX_W).toFixed(2)}px`);}
// Layout pixels per screen pixel: 1 normally, the canvas scale when the site is scaled to fit.
function uiScale(){const shell=document.querySelector('.shop-shell');return shell&&shell.offsetWidth?shell.getBoundingClientRect().width/shell.offsetWidth:1;}
fitLandscape();window.addEventListener('resize',fitLandscape);window.addEventListener('orientationchange',fitLandscape);
function takeBook(id){if(pickupTimer)return;surpriseRun++;if(matchMedia('(prefers-reduced-motion: reduce)').matches){openBook(id);return;}const p=data.find(p=>p.id===id),spine=stage.querySelector(`[data-spine="${id}"]`),bounds=stage.getBoundingClientRect(),position=spine?.getBoundingClientRect(),k=uiScale();const overlay=document.createElement('div');overlay.className='book-pickup-overlay';const x=position?(position.left-bounds.left+position.width/2)/k:bounds.width/k/2,y=position?(position.top-bounds.top+position.height/2)/k:bounds.height/k/2;overlay.style.setProperty('--from-x',`${x-bounds.width/k/2}px`);overlay.style.setProperty('--from-y',`${y-bounds.height/k/2}px`);overlay.innerHTML=`<div class="pickup-book" style="--pickup-ratio:${p.width/p.height}">${cover(p)}</div><span class="pickup-whisper">${esc(p.name)}</span>`;spine?.classList.add('being-picked');stage.append(overlay);pickupTimer=setTimeout(()=>{pickupTimer=null;openBook(id);},740);}
function surpriseBook(books) {
 if (pickupTimer || !books.length) return;
 const unseen = books.filter(book => !state.seen.includes(book.id));
 const pool = unseen.length ? unseen : books;
 const target = pool[Math.floor(Math.random() * pool.length)];
 if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
  takeBook(target.id);
  return;
 }
 const run = ++surpriseRun;
 let tick = 0;
 const wander = () => {
  if (state.view !== 'shelves' || run !== surpriseRun) return;
  const p = tick < 6 ? books[tick % books.length] : target;
  peekSpine(p.id);
  tick++;
  if (tick <= 6) setTimeout(wander, 85 + tick * 20);
  else {
   stage.querySelector(`[data-spine="${target.id}"]`).classList.add('kami-chosen');
   takeBook(target.id);
  }
 };
 wander();
}
function toggleSaved(id){state.saved=state.saved.includes(id)?state.saved.filter(x=>x!==id):[...state.saved,id];persist();updateHUD();}
function toggleCompare(id){if(state.compare.includes(id))state.compare=state.compare.filter(x=>x!==id);else if(state.compare.length<3)state.compare.push(id);else toast('Choose up to three books. Remove one to make room.');updateHUD();}
function renderBook(){if(bookLoading||bookError){renderBookState();return;}const p=data.find(p=>p.id===state.selected);if(!p){renderEmpty('Book unavailable','Return to the shelf to choose another book.');return;}const s=p.sections[state.section]||{id:'unavailable',label:'Pages',previewKind:null,description:'No section information has been recorded for this planner.'};stage.innerHTML=`<div class="book-heading"><div><span class="eyebrow">${esc(p.brand)} · ${esc(p.edition)}</span><h2>${esc(p.name)}</h2></div><button class="save-book ${state.saved.includes(p.id)?'selected':''}" id="save-book" aria-pressed="${state.saved.includes(p.id)}">${icon('heart')}<span>${state.saved.includes(p.id)?'Saved':'Save'}</span></button></div><div class="book-tabs" role="group" aria-label="Explore this planner">${[['inside','Pages'],['details','Specifications'],['size','Size']].map(([id,label])=>`<button data-book-tab="${id}" class="${state.bookTab===id?'selected':''}" aria-pressed="${state.bookTab===id}">${label}</button>`).join('')}</div><div class="book-content">${state.bookTab==='inside'?`<div class="inside-view"><div class="section-tabs" role="group" aria-label="Planner page sections">${p.sections.map((x,i)=>`<button data-section="${i}" class="${state.section===i?'selected':''}" aria-pressed="${state.section===i}">${esc(x.label)}</button>`).join('')}</div>${renderReader(p,s,state.spread)}<p class="section-caption" aria-live="polite">${esc(s.description)}</p><div class="image-source"><a href="${esc(s.sourceUrl||p.specUrl||p.url)}" target="_blank" rel="noopener noreferrer">Layout reference: ${esc(p.brand)}</a><span>${s.previewKind===null?'Section verified · page preview unavailable.':s.gridMm?'UI reconstruction · fine print and decorative details simplified.':'Approximate layout · grid spacing not verified.'}</span></div></div>`:state.bookTab==='details'?`<div class="details-view"><p class="book-summary">${esc(p.summary)}</p><dl>${[['Edition',p.variant],['Size',p.dimensions],['Thickness',p.thicknessMm==null?'Not verified':`${p.thicknessMm} mm`],['Weight',p.weightGrams==null?'Not verified':`${p.weightApproximate?'Approx. ':''}${p.weightGrams} g`],['Total pages',p.pageCount??'Not verified'],['Paper',p.paper],['Page ruling',p.grid],['Planning',p.layout],['Brand country',p.brandCountry||'Not verified'],['Manufactured in',p.manufacturedIn||'Not verified'],['Language',p.language||'Not verified'],['Last source check',p.verification?.checkedOn||'Not verified']].map(([label,value])=>`<div><dt>${label}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl><p class="tradeoff"><strong>Worth knowing</strong>${esc(p.caution)}</p><a class="source-link" href="${esc(p.specUrl||p.url)}" target="_blank" rel="noopener noreferrer">Check the maker’s specifications ↗</a></div>`:`<div class="proportion-view">${sizeComparison(p)}<div class="proportion-explanation"><span class="eyebrow">CLOSED-BOOK DIMENSIONS</span><h3>${esc(p.dimensions)}</h3><p>${esc(p.sizeNote)}</p><p>Both outlines use the same scale. Screen size is not physical life size.</p><a class="source-link" href="${esc(p.specUrl||p.url)}" target="_blank" rel="noopener noreferrer">Manufacturer’s specification ↗</a></div></div>`}</div><div class="book-actions"><button id="add-compare" class="outline-button">${state.compare.includes(p.id)?'✓ Added to compare':'＋ Compare this book'}</button><a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">Visit ${esc(p.brand)} ↗</a></div>`;
 stage.querySelector('#save-book').onclick=()=>{toggleSaved(p.id);render();};stage.querySelector('#add-compare').onclick=()=>{toggleCompare(p.id);render();};stage.querySelectorAll('[data-book-tab]').forEach(b=>b.onclick=()=>{state.bookTab=b.dataset.bookTab;render();});stage.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>{state.section=Number(b.dataset.section);state.spread=0;render();});if(state.bookTab==='inside')bindReader(stage.querySelector('.ui-reader'),p,s,state.spread,n=>state.spread=n,date=>jumpToDate(p,date));}
function jumpToDate(p,key){const date=new Date(key+'T00:00:00Z');const kind=p.daily?'daily':'weekly';const target=p.sections.findIndex(s=>s.id===kind);if(target<0)return;state.section=target;state.spread=kind==='daily'?Math.max(0,Math.min(182,Math.floor((date-new Date('2027-01-01T00:00:00Z'))/86400000/2))):Math.max(0,Math.min(51,Math.floor((date-new Date('2027-01-04T00:00:00Z'))/86400000/7)));render();}
const questions=[
 {key:'carry',title:'Where will it spend most of its day?',hint:'This helps narrow down the size.',options:[['bag','Always in my bag','Portability matters most.','▱'],['desk','Mostly on my desk','I want room to spread out.','⌂'],['both','A little of both','A balance of space and portability.','☕']]},
 {key:'rhythm',title:'What do you need to see?',hint:'Think about how you make plans.',options:[['week','My whole week','A clear overview of what’s coming.','▦'],['day','One day at a time','A dated page for each day.','▤'],['both','Daily pages and a weekly view','I want both in the same book.','▥']]},
 {key:'weekly',title:'How should a week look?',hint:'These layouts feel surprisingly different.',options:[['horizontal','Days on the left, notes on the right','A horizontal week beside a grid page.','▱'],['vertical','Days in vertical columns','A timetable for appointments and routines.','▥'],['either','Either is fine','Other details matter more.','✳']]},
 {key:'notes',title:'How much extra note space?',hint:'Beyond the dated planning pages.',options:[['lots','A whole notebook’s worth','Collections, projects, and undated daily logs.','▤'],['some','Some space for everyday notes','Enough for lists and things to remember.','▦'],['few','Only a little','Keep the focus on my schedule.','▱']]},
 {key:'dating',title:'What feels right for daily writing?',hint:'A blank grid page is different from a dated daily page.',options:[['dated','Print the dates for me','I want an assigned page for each day.','◷'],['blank','Let me date my own pages','I might skip a day or use three pages.','✎'],['none','I don’t need daily pages','A weekly schedule is enough.','▦']]},
 {key:'structure',title:'How much structure helps you?',hint:'From detailed tracking to a quieter starting point.',options:[['guided','Timelines, trackers, and projects','Give me a system to work with.','▥'],['minimal','A quiet, minimal layout','I’ll bring my own system.','□'],['either','Somewhere in between','I’m happy to explore.','✳']]},
 {key:'pen',title:'What’s usually in your hand?',hint:'Paper differs. Pen and ink still affect the result.',options:[['fountain','A fountain pen','I enjoy thin paper and expressive ink.','✒'],['quick','A gel or ballpoint pen','Quick-drying paper is a plus.','✎'],['erasable','An erasable ballpoint','Plans change. I rewrite them.','↺']]},
 {key:'quotes',title:'Do you like printed quotes?',hint:'Do you enjoy printed words on your planning pages?',options:[['yes','I like a little daily inspiration','Quotes add something to the page.','❝'],['no','Keep it clean and quiet','I prefer no printed quotes.','□'],['either','I don’t mind either way','Show me my matches.','✿']]}
];
function startQuiz(){state.quiz=[];state.question=0;state.resultPage=0;go('quiz');}
function renderQuiz(){const q=questions[state.question];stage.innerHTML=`<div class="quiz-screen"><div class="quiz-progress"><div>${questions.map((_,i)=>`<span class="${i<=state.question?'filled':''}"></span>`).join('')}</div><span>${state.question+1} of ${questions.length}</span></div><span class="eyebrow">Planner finder</span><h2>${q.title}</h2><p>${q.hint}</p><div class="quiz-choices">${q.options.map(([id,title,desc,symbol],i)=>`<button data-answer="${id}" class="${state.quiz[state.question]===id?'answered':''}"><span class="answer-key" aria-hidden="true">${i+1}</span><span><strong>${title}</strong><small>${desc}</small></span><b>＋</b></button>`).join('')}</div><div class="quiz-footer"><button id="quiz-back">${state.question?'Previous question':'Back to shelves'}</button><span>Choose the closest answer.</span></div></div>`;stage.querySelectorAll('[data-answer]').forEach(b=>b.onclick=()=>{state.quiz[state.question]=b.dataset.answer;if(state.question<questions.length-1){state.question++;render();}else go('results');});stage.querySelector('#quiz-back').onclick=()=>{if(state.question){state.question--;render();}else go('shelves');};}
function rankBooks(answers=state.quiz){const a=Object.fromEntries(questions.map((q,i)=>[q.key,answers[i]]));return data.map(p=>{let score=0;const reasons=[],tradeoffs=[];const add=(n,r)=>{score+=n;if(r)reasons.push(r);};if(a.carry==='bag'&&p.width<=130&&p.height<=188)add(4,'A portable format for your bag.');if(a.carry==='desk'&&p.size==='A5')add(4,'An A5 page with room to spread out.');if(a.carry==='both'&&['B6','A5 Slim'].includes(p.size))add(4,'A balance of writing space and portability.');if(a.rhythm==='both'){if(p.daily&&p.weekly)add(9,'Dated daily pages and a weekly view.');else {score-=7;tradeoffs.push(p.daily?'No built-in weekly schedule.':'No dated daily section.');}}if(a.rhythm==='day'){if(p.daily)add(7,'A predated page for every day.');else {score-=6;tradeoffs.push('Daily entries would need your own dates.');}}if(a.rhythm==='week'&&p.weekly)add(6,'A built-in weekly planning view.');if(a.weekly==='horizontal'){if(p.layout.includes('Horizontal'))add(5,'Horizontal weeks beside a notes page.');else if(p.weekly)tradeoffs.push('The weekly layout differs from your preference.');}if(a.weekly==='vertical'){if(p.layout.toLowerCase().includes('vertical'))add(5,'Vertical columns for time-based planning.');else if(p.weekly)tradeoffs.push('The weekly view is not a vertical timetable.');}if(a.notes===p.notes)add(4,p.notes==='lots'?'An extensive undated grid section.':p.notes==='some'?'A useful amount of extra notes space.':'Planning pages take priority over extra notes.');if(a.notes==='lots'&&p.notes==='few'){score-=3;tradeoffs.push('Limited extra notes compared with Common Planner.');}if(a.dating==='dated'){if(p.daily)add(7,'Daily dates are already printed.');else {score-=7;tradeoffs.push('No predated daily pages.');}}if(a.dating==='blank'&&p.notes==='lots')add(7,'Date your own daily logs on blank grid pages.');if(a.dating==='none'&&!p.daily)add(3,'No dated daily pages to keep up with.');if(a.structure===p.structure)add(3,p.structure==='guided'?'Timelines and a more structured system.':'A restrained starting point for your own system.');if(a.pen==='erasable'&&p.paper==='Kokuyo THIN')add(3,'THIN is designed to resist warping from erasing.');if(a.pen==='quick'&&p.paper==='Kokuyo MIO')add(3,'MIO is designed for quicker ink drying.');if(a.pen==='fountain'&&p.paper.startsWith('Tomoe River'))add(2,'Thin Tomoe River paper for your chosen pen.');if(a.quotes==='yes'&&p.quotes)add(2,'Printed quotes are part of the design.');if(a.quotes==='no'){if(p.quotes===false)add(2,'No printed quotes on the planning pages.');else if(p.quotes===true)tradeoffs.push('Includes printed quotes.');}return {p,score,reasons:[...new Set(reasons)],tradeoffs:[...new Set(tradeoffs)]};}).sort((a,b)=>b.score-a.score);}
function renderResults(){const batch=matchMedia('(max-width: 950px)').matches?1:2;const ranked=rankBooks(),pageCount=Math.ceil(ranked.length/batch);state.resultPage=Math.min(state.resultPage,pageCount-1);const shown=ranked.slice(state.resultPage*batch,state.resultPage*batch+batch);stage.innerHTML=`<div class="results-heading"><h2>Your shortlist</h2><p>Matched by size, layout and paper preferences.</p></div><div class="match-grid">${shown.map(({p,reasons,tradeoffs},i)=>`<article class="match-card"><div class="match-cover" style="--cover-bg:${p.color}22">${cover(p)}</div><div class="match-text"><div class="match-copy"><span>${esc(p.brand)}</span><h3>${esc(p.name)}</h3><ul>${reasons.slice(0,2).map(r=>`<li>${r}</li>`).join('')}</ul><p><strong>Trade-off:</strong> ${esc(tradeoffs[0]||p.caution)}</p></div><div class="match-actions"><button class="primary" data-open="${p.id}">Look inside</button><button class="find-on-shelf" data-find-shelf="${p.id}">Find on shelf</button></div></div></article>`).join('')}</div><div class="results-footer"><button id="change-answers">Change my answers</button><div class="pagination"><button id="prev-matches" aria-label="Previous matches" ${state.resultPage===0?'disabled':''}>‹</button><span>${state.resultPage+1} / ${pageCount}</span><button id="next-matches" aria-label="More matches" ${state.resultPage===pageCount-1?'disabled':''}>›</button></div></div>`;bindOpen();stage.querySelectorAll('[data-find-shelf]').forEach(b=>b.onclick=()=>findOnShelf(b.dataset.findShelf));stage.querySelector('#change-answers').onclick=()=>{state.question=0;go('quiz');};stage.querySelector('#prev-matches').onclick=()=>{state.resultPage--;render();};stage.querySelector('#next-matches').onclick=()=>{state.resultPage++;render();};}
function renderSaved(){const batch=shelfCapacity(),books=state.saved.map(id=>data.find(p=>p.id===id));if(!books.length){renderEmpty('Your saved books','Open a book and select Save to keep it here.');return;}const count=Math.ceil(books.length/batch);if(state.page>=count)state.page=0;renderedShelfCapacity=batch;const shown=books.slice(state.page*batch,state.page*batch+batch);if(!shown.some(p=>p.id===state.spinePick))state.spinePick=shown[0].id;const picked=shown.find(p=>p.id===state.spinePick);stage.innerHTML=`<div class="shelf-heading spine-shop-heading"><div><h2>Saved books</h2><p class="collection-meta">Your shortlist, kept on this device.</p></div><span>${books.length} saved</span></div>${spineShop(shown,{picked,saved:state.saved,seen:state.seen,recommended:quizPicks(),collapseEmptyRow:true})}<div class="shelf-bottom spine-shop-bottom"><span id="spine-hint">Heights to scale · spine widths enlarged equally.</span><div class="pagination" ${count===1?'hidden':''}><button id="prev-saved" aria-label="Previous saved books" ${state.page===0?'disabled':''}>‹</button><span>${state.page+1} / ${count}</span><button id="next-saved" aria-label="Next saved books" ${state.page===count-1?'disabled':''}>›</button></div><span>Saved on this device.</span></div>`;bindSpines(shown);stage.querySelector('#prev-saved').onclick=()=>{state.page--;render();};stage.querySelector('#next-saved').onclick=()=>{state.page++;render();};}
function renderEmpty(title,description){stage.innerHTML=`<div class="empty-state">${icon('book')}<h2>${title}</h2><p>${description}</p><button class="primary" id="explore-empty">Explore the shelves</button></div>`;stage.querySelector('#explore-empty').onclick=()=>{state.maker='All makers';go('shelves');};}
function renderCompare(){const books=state.compare.map(id=>data.find(p=>p.id===id));if(!books.length){renderEmpty('Compare up to three books','Open a book and add it to the comparison.');return;}const rows=['Size','Paper','Planning','Daily pages','Notes','Trade-off'];const values=p=>({'Size':`${esc(p.size)} · ${esc(p.dimensions)}`,'Paper':p.paper,'Planning':p.layout,'Daily pages':p.daily?'Dated daily pages':'No dated daily pages','Notes':p.notes==='lots'?'Extensive blank grid section':p.notes==='some'?'Moderate extra notes space':'Limited extra notes','Trade-off':p.caution});stage.innerHTML=`<div class="compare-heading"><h2>Compare books</h2></div><div class="compare-selector" role="group" aria-label="Choose a feature to compare">${rows.map(row=>`<button class="${state.comparisonRow===row?'selected':''}" data-row="${row}" aria-pressed="${state.comparisonRow===row}">${row}</button>`).join('')}</div><div class="compare-grid">${books.map(p=>`<article class="compare-item"><button class="remove-compare" data-remove="${p.id}" aria-label="Remove ${esc(p.name)}">×</button><div class="compare-cover">${cover(p)}</div><span>${esc(p.brand)}</span><h3>${esc(p.name)}</h3><div class="compared-value"><span>${state.comparisonRow}</span><p>${esc(values(p)[state.comparisonRow])}</p></div><button data-open="${p.id}" class="outline-button">Look inside</button></article>`).join('')}</div><div class="compare-footer"><span>Book outlines use one relative scale. Covers are illustrations.</span><button id="compare-more">Browse more books</button></div>`;bindOpen();stage.querySelectorAll('[data-row]').forEach(b=>b.onclick=()=>{state.comparisonRow=b.dataset.row;render();});stage.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{toggleCompare(b.dataset.remove);render();});stage.querySelector('#compare-more').onclick=()=>go('shelves');}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{if(b.dataset.view==='quiz'&&!state.quiz.length)startQuiz();else go(b.dataset.view);});document.querySelector('#start-quiz').onclick=startQuiz;document.querySelector('#back-shelves').onclick=()=>go('shelves');document.addEventListener('keydown',e=>{if(state.view==='quiz'&&['1','2','3'].includes(e.key)&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){const answer=stage.querySelectorAll('[data-answer]')[Number(e.key)-1];if(answer){e.preventDefault();answer.click();return;}}if(e.key==='Escape'){if(pickupTimer){cancelPickup();return;}if(stage.querySelector('.reader-expanded')){stage.querySelector('.reading-view').click();}else if(state.view!=='shelves')go('shelves');}});render();

mountLiveCatalogue();

let compactResults=matchMedia('(max-width: 950px)').matches;window.addEventListener('resize',()=>{const next=matchMedia('(max-width: 950px)').matches;if(next!==compactResults){compactResults=next;if(state.view==='results'||state.view==='shelves'||state.view==='saved'){state.resultPage=0;state.page=0;render();}}});

// Let the shelf respond to its actual available panel, including desktop window resizing.
let shelfResizeFrame=null;function scheduleShelfFit(){if(shelfResizeFrame!==null)return;shelfResizeFrame=requestAnimationFrame(()=>{shelfResizeFrame=null;if((state.view==='shelves'||state.view==='saved')&&renderedShelfCapacity!==shelfCapacity()){state.page=0;render();}drawShelfLink();});}
window.addEventListener('resize',scheduleShelfFit);if(typeof ResizeObserver!=='undefined'){const shelfObserver=new ResizeObserver(scheduleShelfFit);shelfObserver.observe(stage);}

// Link the book being examined to its specifications, like an annotated diagram.
function fitShelfScene() {
 const frame = stage.querySelector('.shelf-diorama');
 if (!frame) return;
 if (!matchMedia('(max-width: 950px)').matches) {
  frame.style.removeProperty('--scene-scale');
  return;
 }
 const width = frame.clientWidth, height = frame.clientHeight;
 // Hidden or not-yet-laid-out frames must not replace a usable scale with zero.
 if (width <= 0 || height <= 0) return;
 const scale = Math.min(width / 520, height / 490);
 if (Number.isFinite(scale) && scale > 0) {
  frame.style.setProperty('--scene-scale', scale);
 }
}
function drawShelfLink(){fitShelfScene();if(state.view!=='shelves'&&state.view!=='saved')return;const floor=stage.querySelector('.spine-shop'),spine=stage.querySelector('.spine-button.is-peeking'),label=stage.querySelector('.pick-card');if(!floor||!spine||!label)return;const k=uiScale(),r=floor.getBoundingClientRect(),a=spine.getBoundingClientRect(),b=label.getBoundingClientRect();if(r.width<=0||r.height<=0||b.left<a.right+12*k)return;let diagram=floor.querySelector('.shelf-connector');if(!diagram){diagram=document.createElementNS('http://www.w3.org/2000/svg','svg');diagram.classList.add('shelf-connector');diagram.setAttribute('aria-hidden','true');floor.prepend(diagram);}diagram.setAttribute('viewBox',`0 0 ${r.width/k} ${r.height/k}`);const x1=(a.right-r.left)/k+8,y1=(a.top-r.top+a.height*.38)/k,x2=(b.left-r.left)/k-9,y2=(b.top-r.top)/k+30,mid=(x1+x2)/2;diagram.innerHTML=`<path d="M${x1} ${y1} C${mid} ${y1},${mid} ${y2},${x2} ${y2}"/><circle cx="${x1}" cy="${y1}" r="3"/><circle cx="${x2}" cy="${y2}" r="3"/>`;}


function renderCatalogueState() {
 const failed = catalogueStatus === 'error';
 const empty = catalogueStatus === 'empty';
 stage.className = 'scene-catalogue-status';
 if (failed && catalogueClosed) {
  document.querySelector('#scene-title').textContent = 'Closed for now';
  stage.innerHTML = `<div class="paper-room-closed-state">${closedShopNotice()}<button type="button" class="closed-check-again" id="retry-catalogue">Check again</button></div>`;
  stage.querySelector('#retry-catalogue').addEventListener('click', loadCatalogue);
  return;
 }
 stage.innerHTML = `<div class="catalogue-status" ${failed ? 'role="alert"' : 'role="status"'}>
  <span class="eyebrow">PAPER ROOM / COLLECTION</span>
  <h2>${failed ? 'The shelf is taking a break.' : empty ? 'The shelf is empty.' : 'Opening the shop…'}</h2>
  <p>${failed ? esc(catalogueError) : empty ? 'No planners are in the catalogue yet.' : 'Loading the planner collection.'}</p>
  ${failed || empty ? '<button type="button" class="primary" id="retry-catalogue">Try again</button>' : ''}
 </div>`;
 stage.querySelector('#retry-catalogue')?.addEventListener('click', loadCatalogue);
}

function renderBookState() {
 if (bookError && bookClosed) {
  document.querySelector('#scene-title').textContent = 'Closed for now';
  stage.innerHTML = `<div class="paper-room-closed-state">${closedShopNotice()}<button type="button" class="closed-check-again" id="retry-book">Check again</button></div>`;
  stage.querySelector('#retry-book').addEventListener('click', () => openBook(state.selected));
  return;
 }
 stage.innerHTML = `<div class="catalogue-status" ${bookError ? 'role="alert"' : 'role="status"'}>
  <span class="eyebrow">INSIDE THE BOOK</span>
  <h2>${bookError ? 'Couldn’t open this book.' : 'Opening your book…'}</h2>
  <p>${bookError ? esc(bookError) : 'Loading its specifications and page sections.'}</p>
  ${bookError ? '<button type="button" class="primary" id="retry-book">Try again</button>' : ''}
 </div>`;
 stage.querySelector('#retry-book')?.addEventListener('click', () => openBook(state.selected));
}

async function loadCatalogue() {
 const version = ++catalogueRequest;
 shopOpening?.dismiss();
 const opening = startShopOpening();
 shopOpening = opening;
 document.body.classList.remove('shop-startup-failed');
 bookRequest++; bookLoading = false; bookError = '';
 catalogueStatus = 'loading'; catalogueError = ''; catalogueClosed = false; state.view = 'shelves';
 render();
 try {
  const planners = (await getPlanners()).map(adaptPlanner);
  if (version !== catalogueRequest) return;
  data = planners;
  const ids = new Set(data.map(p => p.id));
  state.saved = state.saved.filter(id => ids.has(id));
  state.seen = state.seen.filter(id => ids.has(id));
  state.compare = state.compare.filter(id => ids.has(id));
  if (!ids.has(state.selected)) state.selected = data[0]?.id;
  if (!ids.has(state.spinePick)) state.spinePick = data[0]?.id;
  if (!data.some(p => p.brand === state.maker)) state.maker = 'All makers';
  state.page = 0;
  catalogueStatus = data.length ? 'ready' : 'empty';
  render();
  if (data.length) await opening.reveal();
  else opening.dismiss();
 } catch (error) {
  if (version !== catalogueRequest) return;
  catalogueStatus = 'error'; catalogueError = error.message; catalogueClosed = error.status === 503;
  if (catalogueClosed) document.body.classList.add('shop-startup-failed');
  render();
  opening.dismiss();
 }
}

loadCatalogue();
