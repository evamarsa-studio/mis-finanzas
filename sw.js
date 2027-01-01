// Solo se cachean archivos de la aplicación, nunca consultas ni datos financieros.
const CACHE='mis-finanzas-v42';
const ARCHIVOS=['./','./index.html','./estilos/app.css','./manifest.webmanifest','./recursos/icono.svg','./recursos/icono.svg?v=2','./recursos/icono-192.png?v=2','./recursos/icono-192.png','./recursos/icono-512.png','./src/principal.js','./src/servicios/config.js','./src/servicios/api.js','./src/utilidades/formato.js','./src/utilidades/finanzas.js','./src/utilidades/clasificacion.js','./src/componentes/iconos.js','./src/componentes/grafica.js','./src/componentes/formularios.js','./src/modulos/inicio/vista.js','./src/modulos/presupuesto/vista.js','./src/modulos/presupuesto/carpetas.js','./src/modulos/presupuesto/orden.js','./src/modulos/presupuesto/traspasos.js','./src/modulos/presupuesto/real.js','./src/modulos/movimientos/vista.js','./src/modulos/analitica/vista.js','./src/modulos/analitica/calculos.js','./src/modulos/analitica/componentes.js','./src/modulos/analitica/ahorro.js','./src/modulos/analitica/presupuesto.js','./src/modulos/analitica/gastos.js','./estilos/analitica.css','./estilos/acciones.css','./src/modulos/acciones/menu.js','./src/modulos/acciones/calculos.js','./src/modulos/acciones/lote.js','./src/modulos/acciones/redistribuir.js','./src/modulos/configuracion/vista.js','./src/modulos/configuracion/catalogo.js'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ARCHIVOS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('mis-finanzas-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET'||new URL(e.request.url).origin!==self.location.origin)return;
 const url=new URL(e.request.url);
 // Network first to make edits visible without reinstalling.
 e.respondWith(fetch(e.request).then(response=>{if(response.ok)caches.open(CACHE).then(c=>c.put(e.request,response.clone()));return response;}).catch(()=>caches.match(e.request).then(r=>r||new Response('Sin conexión',{status:503}))));
});
