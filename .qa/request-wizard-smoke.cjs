// Walks the request panel wizard: step validation, Back/Next, review, edit links.
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{
  const page=await browser.newPage();
  await page.goto('http://localhost:3000/contact',{waitUntil:'networkidle'});
  await page.evaluate(()=>localStorage.removeItem('tarto-request-v1'));
  await page.reload({waitUntil:'networkidle'});
  await page.getByRole('link',{name:'Request a Quote',exact:true}).click();
  const d=page.getByRole('dialog');await d.waitFor();
  const step=async()=>d.locator('nav[aria-label="Request progress"] p').textContent();
  const expectStep=async(n)=>{const t=await step();if(!t.includes(`Step ${n} of 4`))throw Error(`Expected step ${n}, got "${t}"`);};
  await expectStep(1);
  // Step 1 blocks until the cake has size + flavour.
  await d.getByRole('button',{name:/^Next/}).click();
  await expectStep(1);
  if(!await d.getByText('Please choose a cake type, size and flavour for every cake.').isVisible())throw Error('No cake validation message');
  const selects=d.locator('fieldset select');
  for(const i of [0,1,2]){const opts=await selects.nth(i).locator('option').allInnerTexts();await selects.nth(i).selectOption({label:opts.find(o=>!o.startsWith('Choose'))});}
  await d.getByRole('button',{name:'Next: Your details'}).click();await expectStep(2);
  if(await page.evaluate(()=>document.activeElement?.textContent)!=='Your details')throw Error('Heading not focused');
  // Step 2 blocks with field errors; focus goes to the first bad field.
  await d.getByRole('button',{name:'Next: Design'}).click();await expectStep(2);
  if(await page.evaluate(()=>document.activeElement?.id)!=='occasionId')throw Error('First error not focused');
  // Blur validation: an error appears on leaving a bad field, clears while fixing it.
  await d.locator('#occasionId').selectOption({index:1});
  await d.locator('#phone').fill('12');
  await d.locator('#email').focus();
  if(!await d.getByText('Please enter a valid phone number.').isVisible())throw Error('No error on blur');
  await d.locator('#email').fill('not-an-email');
  if(await d.getByText('Please enter a valid email address.').isVisible())throw Error('Error shown while typing');
  await d.locator('#email').fill('');
  await d.locator('#phone').fill('0700 123456');
  if(await d.getByText('Please enter a valid phone number.').isVisible())throw Error('Error not cleared after fix');
  await d.locator('#name').fill('Test Customer');
  await d.locator('#phone').fill('0700 123456');
  const t=new Date(Date.now()+7*864e5).toISOString().slice(0,10);
  await d.locator('#eventDate').fill(t);
  await d.locator('#phone').press('Enter'); // Enter acts as Next, does not submit
  await expectStep(3);
  await d.getByRole('button',{name:'Back'}).click();await expectStep(2);
  if(await d.locator('#name').inputValue()!=='Test Customer')throw Error('Value lost on Back');
  await d.getByRole('button',{name:'Next: Design'}).click();await expectStep(3);
  await d.getByRole('button',{name:'Next: Delivery & review'}).click();await expectStep(4);
  await d.locator('#deliveryMethod').selectOption('delivery');
  if(!await d.getByText('Test Customer · 0700 123456').isVisible())throw Error('Review missing details');
  await d.getByRole('button',{name:'Send Quote Request'}).waitFor();
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'.qa/artifacts/request-wizard-review-mobile.png'});
  // Edit link jumps back to the cakes step.
  await d.getByRole('button',{name:'Edit'}).first().click();await expectStep(1);
  console.log('PASS: wizard validates on blur and per step, keeps values, reviews, and edits');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
