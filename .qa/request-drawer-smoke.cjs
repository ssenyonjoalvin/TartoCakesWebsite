// Request drawer: slides in from the edge, closes (animated) via X, backdrop, Esc and pull tab.
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800}});
  await page.goto('http://localhost:3000/contact',{waitUntil:'networkidle'});
  const d=page.locator('dialog.drawer');
  const open=async()=>{await page.getByRole('button',{name:/your cake request/i}).click();await page.waitForFunction(()=>document.querySelector('dialog.drawer')?.open);};
  const expectAnimatedClose=async(how)=>{
   await page.waitForFunction(()=>document.querySelector('dialog.drawer').classList.contains('is-closing'),null,{timeout:2000}).catch(()=>{throw Error(`${how}: no closing animation`)});
   await page.waitForFunction(()=>!document.querySelector('dialog.drawer').open,null,{timeout:2000});
  };
  await open();
  await page.waitForTimeout(500);
  if(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label'))!=='Close')throw Error('Initial focus is not on the X button');
  if(await d.getByText('One cake or several').count())throw Error('Intro text still shown');
  if(await d.getByText('All cakes share').count())throw Error('Note still shown');
  if(await d.getByRole('button',{name:'Continue browsing'}).count())throw Error('Continue browsing still shown');
  if((await d.locator('h3',{hasText:/^Cakes$/}).boundingBox()).height>1)throw Error('Cakes heading still visible'); // sr-only: 1px, screen readers only
  const add=await d.getByRole('button',{name:'Add another cake'}).boundingBox(),next=await d.getByRole('button',{name:/^Next/}).boundingBox();
  if(Math.abs(add.y-next.y)>2)throw Error('Add another cake and Next are not on one row');
  if((await d.getByRole('button',{name:'Close',exact:true}).innerText()).trim()!=='')throw Error('Close button still has text');
  await page.screenshot({path:'.qa/artifacts/request-drawer-desktop.png'});
  await d.getByRole('button',{name:'Close',exact:true}).click();await expectAnimatedClose('X button');
  await open();await page.waitForTimeout(450);
  await page.mouse.click(200,400);await expectAnimatedClose('Backdrop click');
  await open();await page.waitForTimeout(450);
  await page.mouse.click(640,400); // inside the panel: must stay open
  await page.waitForTimeout(400);if(!await d.evaluate(e=>e.open))throw Error('Click inside closed the panel');
  await page.keyboard.press('Escape');await expectAnimatedClose('Escape');
  await open();await page.waitForTimeout(450);
  const tab=await d.locator('button[aria-hidden]').first().boundingBox();
  await page.mouse.click(tab.x+tab.width/2,tab.y+tab.height/2);await expectAnimatedClose('Pull tab');
  await page.setViewportSize({width:390,height:844});
  await open();await page.waitForTimeout(500);
  await d.locator('[data-drawer-scroll]').evaluate(e=>e.scrollTo(0,e.scrollHeight));await page.waitForTimeout(200);
  await page.screenshot({path:'.qa/artifacts/request-drawer-mobile.png'});
  console.log('PASS: drawer slides in, closes with animation via X, backdrop, Esc and pull tab');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
