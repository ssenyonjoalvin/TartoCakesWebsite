// Walks the compare flow: card toggles, tray limit, compare page, remove, request drawer, mobile.
// Set BASE_URL to test another address (default http://localhost:3000).
const {chromium}=require('playwright');
const BASE=process.env.BASE_URL||'http://localhost:3000';
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const errors=[];
 try{
  const page=await browser.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(BASE+'/cakes',{waitUntil:'networkidle'});
  await page.evaluate(()=>localStorage.removeItem('tarto-compare-v1'));
  await page.reload({waitUntil:'networkidle'});
  // Each card has a "Compare <cake name>" checkbox; pick the first unticked one.
  const add=page.locator('label:has(input[type=checkbox]:not(:checked))').filter({has:page.locator('.sr-only',{hasText:/^Compare /})});
  // The screen-reader text is "Compare <cake name>".
  const cakeName=async l=>(await l.locator('.sr-only').textContent()).replace(/^Compare\s+/,'').trim();
  const names=[];
  for(let n=0;n<3;n++){const l=add.first();names.push(await cakeName(l));await l.click();}
  const tray=page.getByRole('complementary',{name:'Cakes to compare'});
  await tray.getByRole('link',{name:'Compare (3)'}).waitFor();
  if(!(await page.getByRole('checkbox',{name:`Compare ${names[0]}`}).isChecked()))throw Error('Picked cake should be ticked');
  // A fourth cake is refused with a notice, and its box springs back unticked.
  const fourth=add.first();const fourthName=await cakeName(fourth);
  await fourth.click();
  await tray.getByText(/up to 3 cakes/).waitFor();
  if(await page.getByRole('checkbox',{name:`Compare ${fourthName}`}).isChecked())throw Error('Fourth cake should stay unticked');
  // The shortlist survives a reload.
  await page.reload({waitUntil:'networkidle'});
  await tray.getByRole('link',{name:'Compare (3)'}).click();
  await page.waitForURL(/\/cakes\/compare\?ids=/);
  await page.getByRole('table').waitFor();
  const headers=await page.locator('thead th a').allTextContents();
  if(headers.map(h=>h.trim()).join('|')!==names.join('|'))throw Error(`Column order ${headers} != ${names}`);
  if(await tray.count())throw Error('Tray should hide on the compare page');
  // Only differences hides identical rows (never adds rows).
  const before=await page.locator('tbody th[scope=row]').count();
  await page.getByRole('checkbox',{name:'Show only differences'}).check();
  const after=await page.locator('tbody th[scope=row]').count();
  if(after>before)throw Error('Differences filter added rows');
  await page.getByRole('checkbox',{name:'Show only differences'}).uncheck();
  // Remove one cake: the URL follows.
  await page.getByRole('button',{name:`Remove ${names[2]} from the comparison`}).click();
  await page.waitForFunction(()=>new URL(location.href).searchParams.get('ids').split(',').length===2);
  await page.waitForFunction(()=>document.querySelectorAll('thead th').length===2);
  // Request this cake opens the existing drawer with that cake.
  await page.getByRole('link',{name:'Request this cake'}).first().click();
  const d=page.getByRole('dialog');await d.waitFor();
  const picked=await d.locator('select').first().inputValue();
  if(picked!==names[0])throw Error(`Drawer cake "${picked}" != "${names[0]}"`);
  await page.keyboard.press('Escape');
  // Phone width: two cakes fit without scrolling sideways.
  const scroller=page.locator('table').locator('xpath=..');
  const overflow=()=>scroller.evaluate(e=>e.scrollWidth-e.clientWidth);
  for(const width of [375,320]){
   await page.setViewportSize({width,height:800});
   if(await overflow()>0)throw Error(`Two cakes should fit at ${width}px`);
   const spill=await page.locator('table a, table td, table th').evaluateAll(els=>els.filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline').map(e=>e.textContent));
   if(spill.length)throw Error(`Text spills out at ${width}px: ${spill.join(' | ')}`);
  }
  await page.setViewportSize({width:375,height:800});
  await page.screenshot({path:process.argv[2]||'compare-mobile.png',fullPage:false});

  // From here on, open links directly with a known shortlist.
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('tarto-compare-v1')||'[]').map(i=>i.slug).join());
  const open=async(ids,shortlist)=>{
   await page.evaluate(list=>localStorage.setItem('tarto-compare-v1',JSON.stringify(list.map(slug=>({slug,name:slug,image:''})))),shortlist);
   await page.goto(`${BASE}/cakes/compare?ids=${ids.join()}`,{waitUntil:'networkidle'});
  };
  const expectSaved=async(want,why)=>{const got=await saved();if(got!==want.join())throw Error(`${why}: expected "${want}", got "${got}"`);};
  const columns=n=>page.waitForFunction(n=>document.querySelectorAll('thead th').length===n&&new URL(location.href).searchParams.get('ids').split(',').length===n,n);
  await page.goto(BASE+'/cakes',{waitUntil:'networkidle'});
  const slugs=await page.locator('article a[aria-label^="View details"]').evaluateAll(a=>[...new Set(a.map(e=>e.pathname.split('/').pop()))]);
  if(slugs.length<5)throw Error('Need at least 5 published cakes');
  const [a,b,c,d1,e1]=slugs;

  // Three cakes scroll sideways and the label column stays pinned.
  await open([a,b,c],[]);
  await expectSaved([a,b,c],'An empty shortlist follows the link');
  if(await overflow()<=0)throw Error('Three cakes should scroll sideways on a phone');
  await scroller.evaluate(e=>{e.scrollLeft=200;});
  const x=await page.locator('tbody th[scope=row]').first().evaluate(e=>e.getBoundingClientRect().left-e.closest('div').getBoundingClientRect().left);
  if(Math.abs(x)>2)throw Error(`Label column moved ${x}px`);
  await page.setViewportSize({width:1280,height:800});
  // Removing a column moves focus to the button that takes its place.
  const removers=page.locator('[data-remove]');
  const nextLabel=await removers.nth(1).getAttribute('aria-label');
  await removers.first().focus();await page.keyboard.press('Enter');await columns(2);
  const focused=await page.evaluate(()=>document.activeElement.getAttribute('aria-label'));
  if(focused!==nextLabel)throw Error(`Focus went to "${focused}", expected "${nextLabel}"`);
  await expectSaved([b,c],'Removing from my own comparison');
  // Below two cakes the table goes, and focus moves to the heading.
  await page.keyboard.press('Enter');
  await page.getByText(/Pick at least one more cake/).waitFor();
  if(await page.evaluate(()=>document.activeElement.id)!=='compare-heading')throw Error('Focus should move to the heading');
  await expectSaved([c],'Removing down to one cake');

  // Someone else's comparison leaves my shortlist alone until I save it.
  const notMine=page.getByText('Your own shortlist is unchanged.');
  await open([a,b,c],[d1,e1]);
  await notMine.waitFor();await expectSaved([d1,e1],'Opening another comparison');
  await page.getByRole('button',{name:/from the comparison/}).first().click();await columns(2);
  await notMine.waitFor();await expectSaved([d1,e1],'Removing a column on it');
  await page.getByRole('link',{name:'Open my shortlist'}).click();
  await page.waitForURL(u=>u.searchParams.get('ids')===`${d1},${e1}`);
  await notMine.waitFor({state:'detached'}).catch(()=>{throw Error('My own shortlist should show no message');});
  await open([a,b],[d1,e1]);
  await page.getByRole('button',{name:'Save these cakes'}).click();
  await page.getByText('These cakes are now your shortlist.').waitFor();
  await expectSaved([a,b],'Saving another comparison');

  // An unpublished cake leaves the shortlist, even when only one cake is left.
  await open([a,'no-such-cake'],[a,'no-such-cake']);
  await page.getByText(/Pick at least one more cake/).waitFor();
  await expectSaved([a],'Unpublished cake');

  // WhatsApp's link preview: cake names, a photo that loads, no other canonical page.
  const html=await(await fetch(`${BASE}/cakes/compare?ids=${a},${b}`,{headers:{'user-agent':'WhatsApp/2.23.20.0'}})).text();
  const head=html.slice(0,html.indexOf('</head>'));
  const og=p=>head.match(new RegExp(`<meta property="og:${p}" content="([^"]*)"`))?.[1]?.replace(/&amp;/g,'&');
  if(!og('title')?.includes(' vs '))throw Error(`Preview title was "${og('title')}"`);
  if(!og('url')?.endsWith(`?ids=${a},${b}`))throw Error(`Preview url was "${og('url')}"`);
  if(/rel="canonical"/.test(head))throw Error('The compare page should have no canonical link');
  if(!/name="robots" content="noindex/.test(head))throw Error('The compare page should stay out of search');
  // The image URL uses the site's configured domain; local photos are checked here instead.
  const image=new URL(og('image'));
  const photo=await fetch(image.hostname==='res.cloudinary.com'?image:BASE+image.pathname);
  if(!photo.ok||!photo.headers.get('content-type').startsWith('image/'))throw Error(`Preview photo failed: ${image}`);
  console.log('preview:',og('title'),'|',og('site_name'),'|',og('image'));

  // Suggestions fill the free slot, then disappear once the page is full.
  await open([a],[a]);
  const suggest=page.getByRole('link',{name:/Add to comparison/});
  await suggest.first().click();await columns(2);
  await suggest.first().click();await columns(3);
  await suggest.first().waitFor({state:'detached'});
  if((await saved()).split(',').length!==3)throw Error('Suggested cakes should join my shortlist');

  // Chosen options reach the request drawer and the WhatsApp question.
  await open([a,b],[]);
  const count=await page.locator('tbody select').first().evaluate(e=>e.closest('td').querySelectorAll('select').length);
  const selects=page.locator('tbody select');
  const chosen=[];
  for(let n=0;n<count;n++){const v=await selects.nth(n).locator('option').last().getAttribute('value');await selects.nth(n).selectOption(v);chosen.push(v);}
  const ask=page.getByRole('link',{name:'Ask Tarto on WhatsApp'});
  if(await ask.count()){
   const message=new URL(await ask.getAttribute('href')).searchParams.get('text');
   for(const v of chosen)if(!message.includes(v))throw Error(`WhatsApp message is missing "${v}"`);
  }else console.log('note: no WhatsApp number set, so "Ask Tarto" was not checked');
  await page.evaluate(()=>localStorage.removeItem('tarto-request-v1'));
  await page.reload({waitUntil:'networkidle'});
  for(let n=0;n<count;n++)await selects.nth(n).selectOption(chosen[n]);
  await page.getByRole('link',{name:'Request this cake'}).first().click();
  const values=await page.getByRole('dialog').locator('select').evaluateAll(els=>els.map(e=>e.value));
  for(const v of chosen)if(!values.includes(v))throw Error(`Drawer is missing "${v}"`);
  await page.keyboard.press('Escape');

  // Closing the share sheet does nothing; a blocked share copies the link.
  await open([a,b],[]);
  for(const [error,copies] of [['AbortError',0],['NotAllowedError',1]]){
   await page.evaluate(name=>{
    window.__copied=0;
    navigator.share=async()=>{throw new DOMException('x',name);};
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{window.__copied++;}}});
   },error);
   await page.getByRole('button',{name:'Share this comparison'}).click();
   await page.waitForTimeout(200);
   const copied=await page.evaluate(()=>window.__copied);
   if(copied!==copies)throw Error(`${error}: copied ${copied} times, expected ${copies}`);
  }
  // Junk ids never crash.
  await page.goto(BASE+'/cakes/compare?ids=bogus,%3Cscript%3E',{waitUntil:'networkidle'});
  await page.getByText('Pick at least two cakes to compare.').waitFor();
  if(errors.length)throw Error(`Page errors: ${errors.join('; ')}`);
  console.log('compare smoke: OK',names);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
