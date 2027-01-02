import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const site = "http://localhost:3096";
const browser = await chromium.launch({executablePath:process.env.CHROME_PATH, args:["--disable-dev-shm-usage"]});
let checkpoint="storefront";
try {
  const page = await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(20000);
  const errors=[];
  page.on("pageerror", error => errors.push(error.name));
  const login = async email => {
    await page.locator('input[name=email]').fill(email);
    await page.locator('input[name=password]').fill("FebSpace-qa-Only-123!");
    await page.locator('input[name=password]').press("Enter");
  };
  const sample = page.waitForResponse(r=>r.url()===site+"/telemetry" && r.status()===204);
  await page.goto(site+"/product?slug=qa-document");
  await page.getByRole("heading",{name:"QA Document",exact:true}).first().waitFor();
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await sample;
  await page.locator('header a[href="/account/orders"]').click();
  await page.waitForURL(site+"/login?next=orders");
  await login("buyer@example.test");
  await page.waitForURL(site+"/account/orders");
  checkpoint="receipt";
  const path = await page.locator('a[href$="/receipt"]:visible').getAttribute("href");
  const pdf = await page.request.get(site+path);
  assert.equal(pdf.status(),200);
  assert((await pdf.body()).toString("ascii",0,4)==="%PDF");
  await page.context().clearCookies();
  checkpoint="order details";
  const url = site+"/account/orders?view="+path.split("/")[3];
  await page.goto(url);
  await page.waitForURL(site+"/login?view=*");
  await login("buyer@example.test");
  await page.waitForURL(url);
  await page.locator('a[href$="/download"]:visible').waitFor();
  assert.equal(await page.getByText(/Resend order link|Gửi lại liên kết/).count(),0);
  await page.getByText(/(Phiên bản|Version) 1 ·/).filter({visible:true}).waitFor();
  checkpoint="preferences";
  await page.goto(site+"/account/growth");
  // Next.js can temporarily keep a hidden streamed copy of the form in the DOM.
  assert.equal(await page.locator("input[name=marketing]:visible").isChecked(),false);
  assert.equal(await page.locator("input[name=reminders]:visible").isChecked(),false);
  await page.getByRole("button",{name:/Tạo liên kết|Create link/}).click();
  checkpoint="share link";
  await page.waitForURL(site+"/account/growth?result=saved");
  const link = await page.locator("input[readonly]:visible").inputValue();
  assert.match(link,/\/r\/[a-f0-9-]{36}$/);
  checkpoint="referral cookie";
  await page.goto(site+new URL(link).pathname);
  await page.waitForURL(site+"/shop");
  assert((await page.context().cookies()).some(c=>c.name==="febspace_ref" && c.httpOnly));
  await page.context().clearCookies();
  checkpoint="admin login";
  await page.goto(site+"/admin");
  await page.waitForURL(site+"/login?next=admin");
  await login("ops@example.test");
  await page.waitForURL(site+"/admin");
  checkpoint="operations";
  await page.goto(site+"/admin?view=operations&section=failed");
  await page.getByRole("heading",{name:"FS-ABCD1234 · FAILED"}).waitFor();
  await page.goto(site+"/admin?view=operations&section=alerts");
  await page.getByRole("heading",{name:/PayOS 1234567/}).waitFor();
  await page.goto(site+"/admin?view=operations&section=browser");
  await page.getByText(/product · (TTFB|FCP|LCP)/).first().waitFor();
  for (const [view,title] of [["growth","Email campaign"],["analytics","Conversion funnel"],["bundles","New bundle"]]) {
    checkpoint=view;
    await page.goto(site+"/admin?view="+view);
    await page.getByRole("heading",{name:title,exact:true}).waitFor();
  }
  checkpoint="draft editor";
  await page.goto(site+"/admin?view=products&edit=new");
  await page.getByText("Draft with Gemini").filter({visible:true}).click();
  await page.getByRole("button",{name:"Generate draft"}).waitFor();
  assert.equal(await page.locator("select[name=status]:visible").inputValue(),"DRAFT");
  checkpoint="browser errors";
  assert.deepEqual(errors,[]);
  console.log("Store, RUM, login, account link, receipt, and admin checks passed");
} catch (error) {
  if (process.env.GITHUB_ACTIONS==="true") {
    const line=error.stack?.match(/e2e\.mjs:(\d+)/)?.[1] ?? 1;
    console.error(`::error file=qa/e2e.mjs,line=${line}::${checkpoint} failed (${error.name})`);
  }
  throw error;
} finally {await browser.close();}
