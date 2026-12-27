(function(){var lang=null,had=false;
try{var raw=localStorage.getItem("sky-settings");had=!!raw;lang=(JSON.parse(raw||"{}")||{}).lang;}catch(e){}
if(lang!=="he"&&lang!=="en")lang=/^he|^iw/i.test(navigator.language||"")?"he":"en";
document.documentElement.lang=lang;document.documentElement.dir=lang==="he"?"rtl":"ltr";
document.title=lang==="he"?"השמיים מעלינו":"Sky Above";
try{var th=JSON.parse(localStorage.getItem("sky-theme")),ni=!!(JSON.parse(localStorage.getItem("sky-ideas")||"{}")||{}).night,dk=ni||th=="dark"||(th=="auto"||th==null)&&matchMedia("(prefers-color-scheme:dark)").matches,h=document.documentElement.classList;h.toggle("night",ni);h.toggle("dark",dk);if(dk)document.querySelector('meta[name="theme-color"]').setAttribute("content","#0f172a");}catch(e){}})();
