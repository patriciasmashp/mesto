const {chromium}=require("playwright-core");const assert=require("node:assert/strict");
(async()=>{const b=await chromium.launch({...(process.env.MESTO_CHROME ? {executablePath:process.env.MESTO_CHROME} : {channel:"chrome"}),headless:true,args:["--enable-unsafe-swiftshader"]});try{
for(const size of [{width:1440,height:900},{width:390,height:844}]){
const p=await b.newPage({viewport:size,reducedMotion:"reduce",isMobile:size.width<500,hasTouch:size.width<500});
p.setDefaultTimeout(20000);
const errs=[];p.on("pageerror",e=>errs.push(e.message));
await p.goto((process.env.MESTO_TEST_URL || "http://127.0.0.1:4177/"));await p.waitForFunction(()=>document.querySelector("#loadingMap").hidden);
for(let i=0;i<(size.width>500?9:1);i++){
await p.locator("#rail button").nth(i).click();
await p.waitForFunction(()=>document.querySelector("#projectGallery").classList.contains("galleryVisible"));
let n=await p.locator("#galleryNo").innerText();
assert.ok(n.includes(String(i+1).padStart(2,"0")));
if(i===0){
 await p.locator(".caseTour").scrollIntoViewIfNeeded();
 const initial=await p.locator("#projectGallery").evaluate(e=>e.scrollTop);
 await p.locator(".caseTour").click(); 
 await p.waitForFunction(()=>document.body.dataset.tourKind==="panorama"&&!document.querySelector("#transition").classList.contains("show"));
 assert.match(await p.locator("#backMap").innerText(),/Назад к проекту/);
 await p.screenshot({path:"tour-refined-"+size.width+".png"});
 await p.locator("#tourDetails").click(); await p.waitForFunction(()=>!document.querySelector("#detailPanel").hidden && document.querySelector("#detailBody img").naturalWidth>0);
 await p.screenshot({path:"tour-details-refined-"+size.width+".png"});
 await p.click("#closeDetails"); await p.click("#toggleTourPins"); assert.equal(await p.locator("#toggleTourPins").getAttribute("aria-pressed"),"false"); await p.click("#toggleTourPins");
 await p.locator("#tourPhotos").click();await p.waitForFunction(()=>!document.querySelector("#galleryLightbox").hidden);await p.click("#lightboxClose");
 await p.click("#panoZoomIn");await p.click("#resetView");await p.click("#backMap");
 await p.waitForFunction(()=>document.querySelector("#projectGallery").classList.contains("galleryVisible"));
 assert.strictEqual(await p.locator("#galleryNo").innerText(),n);
 const restored=await p.locator("#projectGallery").evaluate(e=>e.scrollTop);
 assert.ok(Math.abs(restored-initial)<80,"scroll: "+initial+" "+restored);
 const controls=await p.evaluate(()=>{let a=document.querySelector("#galleryBack").getBoundingClientRect();return a.width>0});assert.ok(controls);
}else{
 await p.locator("#galleryTour").click();await p.waitForFunction(()=>document.body.dataset.tourKind==="panorama"&&!document.querySelector("#transition").classList.contains("show"));
 await p.keyboard.press("Escape");await p.waitForFunction(()=>document.querySelector("#projectGallery").classList.contains("galleryVisible"));
 assert.strictEqual(await p.locator("#galleryNo").innerText(),n);
}
await p.click("#galleryBack");await p.waitForFunction(()=>document.querySelector("#projectGallery").hidden);
console.log(size.width,"case",i+1,"tour → same case → map PASS");
}
assert.deepEqual(errs,[]);await p.close();
}
const q=await b.newPage({viewport:{width:1440,height:900},reducedMotion:"no-preference"});await q.goto((process.env.MESTO_TEST_URL || "http://127.0.0.1:4177/"));await q.waitForFunction(()=>document.querySelector("#loadingMap").hidden);await q.locator("#rail button").first().click();await q.waitForFunction(()=>document.querySelector("#projectGallery").classList.contains("galleryVisible"));console.log("MOTION:",await q.locator(".galleryPhoto").first().evaluate(e=>getComputedStyle(e).animationName));await q.waitForFunction(()=>document.querySelector(".caseMetrics").classList.contains("caseMetricsReveal"));console.log("stat reveal observed");await q.close();
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})