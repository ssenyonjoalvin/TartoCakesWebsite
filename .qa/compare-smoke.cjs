// Walks the compare flow: card toggles, tray limit, compare page, remove, request drawer, mobile.
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 const errors=[];
 try{
  const page=await browser.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://localhost:3000/cakes',{waitUntil:'networkidle'});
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
  // Phone width: table scrolls sideways, label column stays pinned.
  await page.setViewportSize({width:375,height:800});
  const scroller=page.locator('table').locator('xpath=..');
  const wide=await scroller.evaluate(e=>e.scrollWidth>e.clientWidth);
  if(!wide)throw Error('Expected the table to scroll sideways on mobile');
  await scroller.evaluate(e=>{e.scrollLeft=200;});
  const x=await page.locator('tbody th[scope=row]').first().evaluate(e=>e.getBoundingClientRect().left-e.closest('div').getBoundingClientRect().left);
  if(Math.abs(x)>2)throw Error(`Label column moved ${x}px`);
  await page.screenshot({path:process.argv[2]||'compare-mobile.png',fullPage:false});
  // Junk ids never crash.
  await page.goto('http://localhost:3000/cakes/compare?ids=bogus,%3Cscript%3E',{waitUntil:'networkidle'});
  await page.getByText('Pick at least two cakes to compare.').waitFor();
  if(errors.length)throw Error(`Page errors: ${errors.join('; ')}`);
  console.log('compare smoke: OK',names);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
