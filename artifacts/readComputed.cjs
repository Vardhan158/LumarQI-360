const { execFileSync } = require('node:child_process');
const chrome='C:/Program Files/Google/Chrome/Application/chrome.exe', profile=`D:/website Project/LumarQI/Website/artifacts/chrome-profile-${Date.now()}`;
const html=execFileSync(chrome,['--headless','--disable-gpu','--use-angle=swiftshader','--disable-software-rasterizer','--no-sandbox','--disable-dev-shm-usage','--disable-extensions',`--user-data-dir=${profile}`,'--window-size=1600,1200','--dump-dom','file:///D:/website%20Project/LumarQI/Website/artifacts/dashboard-layout-review.html'],{encoding:'utf8',stdio:['ignore','pipe','ignore']});
const raw=html.match(/data-dashboard-computed="([^"]+)"/)[1].replaceAll('&quot;','"').replaceAll('&amp;','&'); console.log(JSON.stringify(JSON.parse(raw),null,2));
