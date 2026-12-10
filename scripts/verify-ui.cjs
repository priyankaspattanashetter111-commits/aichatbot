// Run against local services: node scripts/verify-ui.cjs
// Requires Playwright and Chromium: pnpm add -Dw @playwright/test; pnpm exec playwright install chromium
const fs=require('node:fs/promises');
const path=require('node:path');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const out=path.resolve('docs/screenshots');await fs.mkdir(out,{recursive:true});
 const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_EXECUTABLE_PATH}:{})});
 try{
  const context=await browser.newContext({viewport:{width:1440,height:1000}});const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://localhost:3000');await page.getByRole('heading',{name:/Good things start/}).waitFor();
  await page.screenshot({path:path.join(out,'desktop.png'),fullPage:true});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.getByRole('button',{name:/Find the right words/}).click();
  assert.match(await page.getByRole('textbox',{name:'Message Aura'}).inputValue(),/introduction/);
  await page.getByRole('button',{name:'Send message',exact:true}).click();
  await page.getByRole('dialog').waitFor();
  await page.getByLabel('Your name').fill('Aura Reviewer');
  await page.getByLabel('Email address').fill(process.env.E2E_EMAIL||`review-${Date.now()}@aura.test`);
  await page.getByLabel('Password',{exact:true}).fill('local-review-password-123');
  await page.getByRole('button',{name:'Create your workspace'}).click();
  await page.getByRole('dialog').waitFor({state:'hidden'});
  await page.getByText('Live sync on',{exact:true}).waitFor({timeout:10000});
  await page.getByRole('button',{name:'Send message',exact:true}).click();
  await page.getByText(/no AI provider was called/).first().waitFor();
  const mirror=await page.context().newPage();await mirror.goto('http://localhost:3000');await mirror.getByRole('button',{name:/Help me write a thoughtful/}).click();await mirror.getByText(/no AI provider was called/).first().waitFor();
  await page.getByRole('textbox',{name:'Message Aura'}).fill('Give me a three-step plan');await page.getByRole('button',{name:'Send message',exact:true}).click();
  await mirror.waitForFunction(()=>document.querySelectorAll('.message.assistant').length===2);await mirror.close();
  await page.getByRole('button',{name:'Helpful response',exact:true}).first().click();
  await page.screenshot({path:path.join(out,'conversation.png'),fullPage:true});
  await page.reload();await page.getByRole('button',{name:/Help me write a thoughtful/}).click();
  await page.getByText(/no AI provider was called/).first().waitFor();
  assert.equal(await page.getByRole('button',{name:'Helpful response',exact:true}).first().getAttribute('aria-pressed'),'true');
  await page.getByRole('button',{name:'Settings & preferences'}).click();
  await page.getByRole('button',{name:'Dark',exact:true}).click();
  await page.getByLabel('Assistant name').fill('Nova');
  await page.getByRole('button',{name:'Save preferences'}).click();
  await page.getByRole('dialog').waitFor({state:'hidden'});
  assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
  await page.screenshot({path:path.join(out,'dark.png'),fullPage:true});
  await page.reload();await page.waitForFunction(()=>document.documentElement.dataset.theme==='dark');
  await page.getByRole('button',{name:'Open calendar planner'}).click();await page.getByLabel('Event title').fill('Project review');await page.getByLabel('Start time (your device’s timezone)').fill('2030-01-15T10:00');
  const download=page.waitForEvent('download');await page.getByRole('button',{name:/Download calendar file/}).click();const eventFile=await download;assert.match(await fs.readFile(await eventFile.path(),'utf8'),/SUMMARY:Project review/);await page.screenshot({path:path.join(out,'calendar.png'),fullPage:true});await page.getByRole('button',{name:'Close dialog'}).click();
  const admin=page.getByRole('button',{name:'Usage & analytics'});
  if(await admin.count()){await admin.click();await page.getByText('AI responses',{exact:true}).waitFor();await page.screenshot({path:path.join(out,'analytics.png'),fullPage:true});await page.getByRole('button',{name:'Close dialog'}).click();}
  const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await phone.goto('http://localhost:3000');await phone.getByRole('heading',{name:/Good things start/}).waitFor();
  await phone.screenshot({path:path.join(out,'mobile.png'),fullPage:true});
  assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await phone.getByRole('button',{name:'Open navigation'}).click();
  await phone.getByRole('button',{name:'Settings & preferences'}).click();
  await phone.getByRole('dialog').waitFor();
  assert.deepEqual(errors,[]);console.log('UI checks passed: onboarding, chat, rating, reload persistence, preferences, desktop/mobile layout.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
