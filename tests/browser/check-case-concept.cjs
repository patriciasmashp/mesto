const { chromium }=require("playwright-core");
const assert=require("node:assert/strict");
(async()=>{const browser=await chromium.launch({...(process.env.MESTO_CHROME ? {executablePath:process.env.MESTO_CHROME} : {channel:"chrome"}),headless:true,args:["--enable-unsafe-swiftshader"]});try{
for(const size of [{width:1440,height:900},{width:390,height:844}]){
const page=await browser.newPage({viewport:size,reducedMotion:"reduce",isMobile:size.width<500,hasTouch:size.width<500});
const errors=[];page.on("pageerror",e=>errors.push(e.message));
await page.goto((process.env.MESTO_TEST_URL || "http://127.0.0.1:4177/"));
await page.waitForFunction(()=>document.querySelector("#loadingMap").hidden);
await page.locator("#rail button").first().click();
await page.waitForFunction(()=>document.querySelector("#projectGallery").classList.contains("galleryVisible"));
await page.waitForFunction(()=>[...document.querySelectorAll(".galleryPhoto img")].every(e=>e.complete&&e.naturalWidth>0));
await page.waitForTimeout(500);
assert.equal(await page.locator(".caseMetrics .caseStats dd").count(),3);
const dimensions=await page.evaluate(()=>{let g=document.querySelector("#projectGallery"),m=document.querySelector(".caseMetrics").getBoundingClientRect();return {width:g.clientWidth,scrollWidth:g.scrollWidth,metricsTop:Math.round(m.top),metricsBottom:Math.round(m.bottom),nums:[...document.querySelectorAll(".caseStats dd")].map(e=>({label:e.textContent,overflow:e.scrollWidth>e.clientWidth+1}))}});
console.log(size.width,JSON.stringify(dimensions));
assert.ok(dimensions.scrollWidth<=dimensions.width+1);
assert.ok(dimensions.nums.every(n=>!n.overflow));
await page.screenshot({path:"case-"+size.width+"-top.png"});
await page.locator("#caseContent").scrollIntoViewIfNeeded();
await page.screenshot({path:"case-"+size.width+"-body.png"});
await page.locator(".galleryPhoto").first().click();
await page.waitForFunction(()=>!document.querySelector("#galleryLightbox").hidden);
await page.click("#lightboxClose");
await page.locator(size.width<500?"#galleryTourMobile":"#galleryTour").click();
await page.waitForFunction(()=>document.body.dataset.tourKind==="panorama"&&!document.querySelector("#transition").classList.contains("show"));
await page.click("#backMap");
await page.waitForFunction(()=>document.body.dataset.mode==="map");
assert.deepEqual(errors,[]);
await page.close();
console.log(size.width,"PASS gallery, lightbox, tour, return");
}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});