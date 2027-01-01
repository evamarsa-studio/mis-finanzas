import {getSession,login,logout,loadData,insert,update,rpc} from './servicios/api.js';
import {today,monthOf,monthName,shiftMonth,esc,cent,euro} from './utilidades/formato.js';
import {resumenMes} from './utilidades/finanzas.js';
import {icon} from './componentes/iconos.js';
import {vistaInicio} from './modulos/inicio/vista.js';
import {vistaPresupuesto,vistaPartidasPresupuesto} from './modulos/presupuesto/vista.js';
import {grupoVisual,filasPresupuesto,moverPartida,cambiosOrden,guardarOrden,opcionesSubgrupos,claveSeccionSubgrupo,ordenarSecciones,maestrasClasificadas,cambiosOrdenCarpetas} from './modulos/presupuesto/orden.js';
import {claveCarpetaPresupuesto} from './modulos/presupuesto/carpetas.js';
import {datosReal,cerrarEdicionGuardada} from './modulos/presupuesto/real.js';
import {vistaMovimientos} from './modulos/movimientos/vista.js';
import {vistaAnalitica} from './modulos/analitica/vista.js';
import {vistaConfiguracion} from './modulos/configuracion/vista.js';
import * as forms from './componentes/formularios.js';
import {menuAcciones} from './modulos/acciones/menu.js';
import {registrarLote} from './modulos/acciones/lote.js';
import {redistribuir} from './modulos/acciones/redistribuir.js';
const app=document.getElementById('app'),toast=document.getElementById('toast');
const estado={datos:null,mes:monthOf(today()),pantalla:'inicio',seccion:'',filtroPresupuesto:'todo',busquedaPresupuesto:'',categoriaPresupuesto:'todos',subgrupoPresupuesto:'todos',filtroMovimientos:'todos',ejercicioConfig:null,mesConfig:null,edicionReal:null,ultimoReal:null,ordenEdicion:null,carpetasCerradas:new Set(),carpetasAbiertasPresupuesto:new Set(),mostrarFueraVigencia:false,analitica:{seccion:'ahorro',periodo:'anio',anio:null,mes:null,tipo:'gasto',grupo:'todos',subgrupo:'todos',partida:'todos',nivel:'subgrupos',metrica:'real'}};
let toastTimer;
function notificar(mensaje){clearTimeout(toastTimer);toast.textContent=mensaje;toast.className='toast';toastTimer=setTimeout(()=>{toast.textContent='';toast.className='';},3500);}
function mesesDisponibles(){
 return (estado.datos?.ejercicios||[]).slice().sort((a,b)=>a.anio-b.anio).flatMap(e=>Array.from({length:12},(_,i)=>e.anio+'-'+String(i+1).padStart(2,'0')+'-01'));
}
function ajustarMes(){const meses=mesesDisponibles();if(!meses.includes(estado.mes)&&meses.length){const actual=monthOf(today());estado.mes=meses.includes(actual)?actual:meses[0];}}
async function actualizar(mensaje){try{estado.datos=await loadData();ajustarMes();render();if(mensaje)notificar(mensaje);}catch(e){if(!getSession())renderLogin(e.message);else{notificar('No se pudo actualizar: '+e.message);if(!estado.datos)renderError(e.message);}}}
forms.configurarFormularios({estado,actualizar});
function renderLogin(error=''){
 app.innerHTML='<section class="login"><div class="brand"><img class="brand-mark" src="./recursos/icono.svg?v=2" alt=""> Mis finanzas</div><h1>Tu dinero, en orden.</h1><p class="muted">Accede a tu presupuesto personal y a tus movimientos.</p><article class="card"><form id="login-form" class="dialog-form"><label>Correo electrónico<input name="email" type="email" autocomplete="username" required placeholder="Tu correo personal"></label><label>Contraseña<input name="password" type="password" autocomplete="current-password" required placeholder="Tu contraseña"></label><p class="form-error">'+esc(error)+'</p><button class="primary" type="submit">Entrar</button></form></article><p class="muted small">Acceso privado. Tu información financiera se consulta únicamente después de iniciar sesión.</p></section>';
 app.querySelector('form').addEventListener('submit',async e=>{e.preventDefault();const fd=new FormData(e.target),b=e.target.querySelector('button'),err=e.target.querySelector('.form-error');b.disabled=true;b.textContent='Entrando…';err.textContent='';
 try{await login(String(fd.get('email')).trim(),String(fd.get('password')));app.innerHTML='<div class="loading">Cargando tus finanzas…</div>';await actualizar();}catch(ex){err.textContent='No se pudo iniciar sesión. '+ex.message;b.disabled=false;b.textContent='Entrar';}});
}
function renderError(m){app.innerHTML='<article class="card login"><h2>No se pudo cargar</h2><p class="muted">'+esc(m)+'</p><button class="primary wide" data-action="recargar">Reintentar</button><button class="text wide" data-action="salir">Cerrar sesión</button></article>';}
function nav(){
 const item=(id,label,ico)=>'<button data-action="nav" data-tab="'+id+'" class="'+(estado.pantalla===id?'active':'')+'" aria-label="'+label+'">'+icon(ico)+'<span>'+label+'</span></button>';
 return '<nav class="nav" aria-label="Navegación principal">'+item('inicio','Inicio','home')+item('presupuesto','Presupuesto','budget')+'<button class="create" data-action="acciones-rapidas" aria-label="Acciones rápidas">＋</button>'+item('movimientos','Movimientos','movements')+item('analitica','Analítica','savings')+'</nav>';
}
function selectorMes(r){
 const meses=mesesDisponibles(),indice=meses.indexOf(estado.mes),actual=monthOf(today());
 return '<div class="monthbar"><button data-action="mes-prev" '+(indice<=0?'disabled':'')+' aria-label="Mes anterior">‹</button><div class="monthlabel"><select class="month-picker" id="selector-mes" aria-label="Seleccionar mes">'+meses.map(m=>'<option value="'+m+'" '+(m===estado.mes?'selected':'')+'>'+esc(monthName(m))+'</option>').join('')+'</select><span class="status '+(r.cerrado?'closed':'')+'">'+(r.cerrado?'Cerrado':estado.mes>actual?'Futuro':'Abierto')+'</span>'+(estado.mes!==actual&&meses.includes(actual)?'<button class="today-link" data-action="ir-hoy">Volver a este mes</button>':'')+'</div><button data-action="mes-next" '+(indice>=meses.length-1?'disabled':'')+' aria-label="Mes siguiente">›</button></div>';
}
function guardarCarpetas(){
 for(const d of app.querySelectorAll('details[data-carpeta]')){
  const clave=d.dataset.carpeta;
  if(clave.startsWith('presupuesto:')){
   if(d.open)estado.carpetasAbiertasPresupuesto.add(clave);else estado.carpetasAbiertasPresupuesto.delete(clave);
  }else if(d.open)estado.carpetasCerradas.delete(clave);else estado.carpetasCerradas.add(clave);
 }
}
function actualizarBotonCarpetas(){
 const boton=app.querySelector('[data-action="alternar-carpetas-presupuesto"]');
 if(!boton)return;
 const carpetas=[...app.querySelectorAll('.carpeta-grupo')];
 boton.disabled=!carpetas.length;boton.textContent=carpetas.some(d=>d.open)?'Plegar todo':'Desplegar todo';
}
function render(reiniciarPresupuesto=false){
 if(!getSession())return renderLogin();
 if(!estado.datos)return;
 guardarCarpetas();if(reiniciarPresupuesto)estado.carpetasAbiertasPresupuesto.clear();
 const r=resumenMes(estado.datos,estado.mes);
 if(!estado.datos.ejercicios.length){app.innerHTML='<article class="card login"><h2>Sin ejercicio configurado</h2><p>Necesitas un ejercicio antes de empezar.</p><button class="secondary wide" data-action="nuevo-ejercicio">Crear ejercicio</button><button class="text wide" data-action="salir">Cerrar sesión</button></article>';return;}
 const pantalla=estado.pantalla;
 if(pantalla==='presupuesto'&&!opcionesSubgrupos(r,estado.categoriaPresupuesto).some(([v])=>v===estado.subgrupoPresupuesto))estado.subgrupoPresupuesto='todos';
 const contenido=pantalla==='inicio'?vistaInicio(r,selectorMes(r)):pantalla==='presupuesto'?vistaPresupuesto(r,estado.filtroPresupuesto,estado.edicionReal,estado.datos.cuentas,estado.ultimoReal,estado.ordenEdicion,estado.busquedaPresupuesto,estado.categoriaPresupuesto,selectorMes(r),estado.subgrupoPresupuesto,estado.carpetasAbiertasPresupuesto):pantalla==='movimientos'?vistaMovimientos(estado.datos,r,estado.filtroMovimientos):pantalla==='analitica'?vistaAnalitica(estado.datos,estado.analitica):vistaConfiguracion(estado.datos,r,estado.seccion,estado.ejercicioConfig,estado.mesConfig,estado.carpetasCerradas,estado.mostrarFueraVigencia);
 app.innerHTML='<header class="top"><div class="brand"><img class="brand-mark" src="./recursos/icono.svg?v=2" alt=""> Mis finanzas</div><button class="icon-btn" data-action="config" data-section="" aria-label="Configuración">'+icon('settings')+'</button></header>'+(['config','presupuesto','inicio','analitica'].includes(pantalla)?'':selectorMes(r))+(navigator.onLine?'':'<p class="offline">Sin conexión. No se pueden sincronizar nuevos movimientos.</p>')+'<section id="contenido">'+contenido+'</section>'+nav();
 actualizarBotonCarpetas();
}
function ir(pantalla){estado.ordenEdicion=null;estado.edicionReal=null;estado.ultimoReal=null;estado.pantalla=pantalla;if(pantalla==='analitica'&&estado.analitica.anio===null){estado.analitica.anio=Number(estado.mes.slice(0,4));estado.analitica.mes=Number(estado.mes.slice(5,7));}if(pantalla==='presupuesto'){estado.filtroPresupuesto='todo';limpiarBusqueda();}render(pantalla==='presupuesto');window.scrollTo(0,0);}
function limpiarBusqueda(){estado.busquedaPresupuesto='';estado.categoriaPresupuesto='todos';estado.subgrupoPresupuesto='todos';}
function refrescarPartidas(abrir=false){
 const destino=app.querySelector('#partidas-presupuesto');if(!destino||!estado.datos)return;
 guardarCarpetas();
 estado.ordenEdicion=null;estado.edicionReal=null;estado.ultimoReal=null;
 const r=resumenMes(estado.datos,estado.mes),opciones=opcionesSubgrupos(r,estado.categoriaPresupuesto),selector=app.querySelector('#subgrupo-partida-filtro');
 if(!opciones.some(([v])=>v===estado.subgrupoPresupuesto))estado.subgrupoPresupuesto='todos';
 if(selector)selector.innerHTML=opciones.map(([v,n])=>'<option value="'+esc(v)+'" '+(estado.subgrupoPresupuesto===v?'selected':'')+'>'+esc(n)+'</option>').join('');
 destino.innerHTML=vistaPartidasPresupuesto(r,estado.filtroPresupuesto,null,estado.datos.cuentas,null,null,estado.busquedaPresupuesto,estado.categoriaPresupuesto,estado.subgrupoPresupuesto,estado.carpetasAbiertasPresupuesto);
 if(abrir){for(const d of destino.querySelectorAll("details[data-carpeta]"))d.open=true;guardarCarpetas();}
 actualizarBotonCarpetas();
}
function mesNuevo(mes){estado.ordenEdicion=null;estado.edicionReal=null;estado.ultimoReal=null;estado.mes=mes;render(estado.pantalla==='presupuesto');window.scrollTo(0,0);}
function exportar(){
 const d=estado.datos,anio=estado.mes.slice(0,4), m=d.movimientos.filter(x=>x.fecha.startsWith(anio)),p=new Map(d.partidas.map(x=>[x.id,x.nombre])),c=new Map(d.cuentas.map(x=>[x.id,x.nombre]));
 const fuga=x=>{let s=String(x??'');if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const lineas=[['Fecha','Tipo','Cuenta','Cuenta destino','Partida','Importe','Descripción'],...m.map(v=>[v.fecha,v.tipo,c.get(v.id_cuenta),c.get(v.id_cuenta_destino),p.get(v.id_partida),String(v.importe).replace('.',','),v.descripcion])].map(r=>r.map(fuga).join(';')).join('\r\n');
 const blob=new Blob(['\ufeff'+lineas],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='movimientos-'+anio+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
app.addEventListener('input',e=>{if(e.target.id==='buscar-partida'){if(estado.ordenEdicion?.guardando){e.target.value=estado.busquedaPresupuesto;return;}estado.busquedaPresupuesto=e.target.value;refrescarPartidas(true);}});
app.addEventListener('change',e=>{if(estado.ordenEdicion?.guardando){if(e.target.id==='selector-mes')e.target.value=estado.mes;return;}if(e.target.id==='selector-mes')mesNuevo(e.target.value);
 if(e.target.id.startsWith('analitica-')){
  const clave=e.target.id.slice('analitica-'.length),f=estado.analitica;
  if(['anio','periodo','mes','grupo','subgrupo','partida'].includes(clave)){
   f[clave]=['anio','mes'].includes(clave)?Number(e.target.value):e.target.value;
   if(clave==='anio'){f.grupo='todos';f.subgrupo='todos';f.partida='todos';}
   if(clave==='grupo'){f.subgrupo='todos';f.partida='todos';}
   if(clave==='subgrupo'){f.partida='todos';f.nivel=f.subgrupo==='todos'?'subgrupos':'partidas';}
   if(clave==='partida'&&f.partida!=='todos')f.nivel='partidas';
   render();
   app.querySelector('#'+e.target.id)?.focus({preventScroll:true});
  }
 }
 if(e.target.id==='mostrar-fuera-vigencia'){estado.mostrarFueraVigencia=e.target.checked;render();}if(e.target.id==='ejercicio-config'){estado.ejercicioConfig=Number(e.target.value);render();}if(e.target.id==='mes-config'){estado.mesConfig=Number(e.target.value);render();}if(e.target.id==='categoria-partida'){estado.categoriaPresupuesto=e.target.value;estado.subgrupoPresupuesto='todos';refrescarPartidas(true);}if(e.target.id==='subgrupo-partida-filtro'){estado.subgrupoPresupuesto=e.target.value;refrescarPartidas(true);}if(e.target.id==='filtro-movimientos'){estado.filtroMovimientos=e.target.value;render();}});
app.addEventListener('toggle',e=>{if(e.target.matches?.('.carpeta-grupo'))actualizarBotonCarpetas();},true);
app.addEventListener('click',async e=>{
 const resumen=e.target.closest('summary');
 if(resumen&&estado.ordenEdicion){
  const carpeta=resumen.parentElement,edicion=estado.ordenEdicion;
  if(carpeta.open&&[claveCarpetaPresupuesto(edicion.grupo),claveCarpetaPresupuesto(edicion.grupo,edicion.subgrupo)].includes(carpeta.dataset.carpeta)){e.preventDefault();notificar('Guarda o cancela el orden antes de plegar esta carpeta.');return;}
 }
 const btn=e.target.closest('[data-action]');if(!btn||btn.disabled||estado.ordenEdicion?.guardando)return;
 const a=btn.dataset.action,id=btn.dataset.id,r=estado.datos?resumenMes(estado.datos,estado.mes):null;
 try{
  if(a==='nav')ir(btn.dataset.tab);
  else if(['analitica-seccion','analitica-tipo','analitica-nivel','analitica-metrica'].includes(a)){
   const clave=a.slice('analitica-'.length);
   estado.analitica[clave]=btn.dataset.value;render();
  }
  else if(a==='pendientes'){estado.ordenEdicion=null;estado.edicionReal=null;estado.ultimoReal=null;estado.pantalla='presupuesto';estado.filtroPresupuesto='pendientes';limpiarBusqueda();render(true);window.scrollTo(0,0);}
  else if(a==='filtro-presupuesto'){estado.ordenEdicion=null;estado.edicionReal=null;estado.ultimoReal=null;estado.filtroPresupuesto=btn.dataset.value;limpiarBusqueda();render(true);}
  else if(a==='mes-prev'||a==='mes-next'){const m=shiftMonth(estado.mes,a==='mes-prev'?-1:1);if(mesesDisponibles().includes(m))mesNuevo(m);}
  else if(a==='ir-hoy')mesNuevo(monthOf(today()));
  else if(a==='ir-mes'){estado.pantalla='presupuesto';mesNuevo(btn.dataset.month);}
  else if(a==='alternar-carpetas-presupuesto'){
   const grupos=[...app.querySelectorAll('.carpeta-grupo')],abrir=!grupos.some(d=>d.open);
   if(estado.ordenEdicion||estado.edicionReal){notificar('Termina la edición para plegar las carpetas.');return;}
   for(const d of app.querySelectorAll('#partidas-presupuesto details[data-carpeta]'))d.open=abrir;
   guardarCarpetas();actualizarBotonCarpetas();
  }
  else if(a==='ordenar-grupo'){
   const grupo=btn.dataset.grupo,subgrupo=btn.dataset.subgrupo,ids=filasPresupuesto(r,estado.filtroPresupuesto,estado.busquedaPresupuesto,estado.categoriaPresupuesto,estado.subgrupoPresupuesto).filter(p=>grupoVisual(p)===grupo&&claveSeccionSubgrupo(p)===subgrupo).map(p=>p.id_partida);
   if(ids.length<2)return;
   estado.edicionReal=null;estado.ordenEdicion={modo:'partidas',grupo,subgrupo,original:ids,ids:ids.slice(),guardando:false};render();
  }
  else if(a==='ordenar-carpetas'){
   const grupo=btn.dataset.grupo,filas=filasPresupuesto(r,estado.filtroPresupuesto,estado.busquedaPresupuesto,estado.categoriaPresupuesto,estado.subgrupoPresupuesto).filter(p=>grupoVisual(p)===grupo),ids=ordenarSecciones(filas).map(([k])=>k);
   if(ids.length<2)return;
   estado.edicionReal=null;estado.ordenEdicion={modo:'carpetas',grupo,original:ids,ids:ids.slice(),guardando:false};render();
  }
  else if(a==='mover-partida'||a==='mover-carpeta'){
   const edicion=estado.ordenEdicion;if(!edicion)return;
   const y=btn.getBoundingClientRect().top;
   edicion.ids=moverPartida(edicion.ids,id,Number(btn.dataset.direccion));render();
   const botones=[...app.querySelectorAll('[data-action="'+a+'"]')],nuevo=botones.find(b=>b.dataset.id===id&&b.dataset.direccion===btn.dataset.direccion&&!b.disabled)||botones.find(b=>b.dataset.id===id&&!b.disabled);
   if(nuevo){window.scrollBy(0,nuevo.getBoundingClientRect().top-y);nuevo.focus({preventScroll:true});}
  }
  else if(a==='cancelar-orden'){estado.ordenEdicion=null;render();}
  else if(a==='guardar-orden'){
   const edicion=estado.ordenEdicion;if(!edicion)return;
   edicion.guardando=true;render();
   try{
    const maestras=maestrasClasificadas(estado.datos).filter(p=>grupoVisual(p)===edicion.grupo);
    const cambios=edicion.modo==='carpetas'?cambiosOrdenCarpetas(maestras,edicion.original,edicion.ids):cambiosOrden(maestras.filter(p=>claveSeccionSubgrupo(p)===edicion.subgrupo),edicion.original,edicion.ids);
    await guardarOrden(cambios,async(id,orden)=>{
     const filas=await update('partidas',id,{orden});
     if(!Array.isArray(filas)||!filas.some(p=>p.id===id&&Number(p.orden)===orden))throw new Error('No se guardó una de las partidas.');
    });
    const ordenes=new Map(cambios.map(c=>[c.id,c.orden]));
    for(const p of estado.datos.partidas)if(ordenes.has(p.id))p.orden=ordenes.get(p.id);
    for(const p of estado.datos.vista_control_mensual)if(ordenes.has(p.id_partida))p.orden=ordenes.get(p.id_partida);
    estado.ordenEdicion=null;render();notificar('Orden guardado');
   }catch(err){edicion.guardando=false;render();throw err;}
  }
  else if(a==='nuevo-traspaso'){
   if(r.cerrado||r.futuro)throw new Error('Solo puedes registrar traspasos de un mes abierto que ya ha empezado.');
   estado.ordenEdicion=null;estado.edicionReal=null;forms.movimiento(null,null,btn.dataset.direccion);
  }
  else if(a==='editar-traspaso'){
   if(r.cerrado)throw new Error('Reabre el mes antes de cambiar el presupuesto.');
   estado.ordenEdicion=null;estado.edicionReal={direccionTraspaso:btn.dataset.direccion,modo:'lapiz'};
   render();app.querySelector('[data-previsto-traspaso-form] input[name=importe]')?.focus();
  }
  else if(a==='editar-traspaso-real'){
   if(r.cerrado||r.futuro)throw new Error('El mes no permite editar movimientos reales.');
   const direccion=btn.dataset.direccion,movimientos=direccion==='ahorro'?r.traspasosAhorro:r.traspasosEntrada;
   if(!movimientos.some(m=>m.id===id))throw new Error('No se encontró el movimiento.');
   forms.movimiento(null,id,direccion);
  }
  else if(a==='restaurar-traspaso'){
   if(r.cerrado)throw new Error('Reabre el mes antes de cambiar el presupuesto.');
   btn.disabled=true;const edicion=estado.edicionReal;
   try{await rpc('ajustar_presupuesto_traspaso_mensual',{p_mes:r.mes,p_tipo:btn.dataset.direccion,p_importe_previsto:null});cerrarEdicionGuardada(estado,r.mes,edicion);await actualizar('Previsión habitual restaurada');}
   catch(err){btn.disabled=false;throw err;}
  }
  else if(a==='acciones-rapidas'){estado.ordenEdicion=null;estado.edicionReal=null;menuAcciones(estado.datos,estado.mes,{nuevo:mes=>forms.movimiento(null,null,null,mes),lote:mes=>registrarLote(estado,mes),redistribuir:mes=>redistribuir(estado,mes)});}
  else if(a==='nuevo'){estado.ordenEdicion=null;if(r?.cerrado)throw new Error('El mes está cerrado. Reábrelo para anotar movimientos.');forms.movimiento(id);}
  else if(a==='real-partida'||a==='editar-real-tique'){
   estado.ordenEdicion=null;
   const modo=a==='editar-real-tique'?'lapiz':btn.dataset.modo||(btn.dataset.nuevo==='1'?'monedas':'lapiz');
   if(r.cerrado||(r.mes>monthOf(today())&&modo!=='lapiz'))throw new Error('Solo puedes registrar el real en un mes abierto que ya ha empezado.');
   estado.edicionReal={idPartida:id,idMovimiento:a==='editar-real-tique'?btn.dataset.movimiento:null,modo};
   render();app.querySelector(modo==='lapiz'?'[data-previsto-form] input[name=importe], [data-real-form] input[name=importe]':'[data-real-form] input[name=importe]')?.focus();
  }
  else if(a==='cancelar-real'){estado.edicionReal=null;render();}
  else if(a==='editar-movimiento')forms.movimiento(null,id);
  else if(a==='editar-mes')forms.presupuestoMensual(id,btn.dataset.month);
  else if(a==='editar-base')forms.presupuestoBase(id);
  else if(a==='editar-prevision-traspaso')forms.previsionTraspaso(btn.dataset.month,btn.dataset.direccion);
  else if(a==='editar-objetivo-ahorro')forms.objetivoAhorro(btn.dataset.year);
  else if(a==='editar-cuenta')forms.cuenta(id);
  else if(a==='editar-partida')forms.partida(id,btn.dataset.tipo,btn.dataset.grupo,btn.dataset.subtipo);
  else if(a==='nuevo-grupo')forms.grupoPartida(btn.dataset.tipo);
  else if(a==='editar-grupo')forms.grupoPartida(btn.dataset.tipo,btn.dataset.grupo);
  else if(a==='nuevo-subtipo')forms.subtipoPartida(null,btn.dataset.tipo,btn.dataset.grupo);
  else if(a==='editar-subtipo')forms.subtipoPartida(id);
  else if(a==='editar-ejercicio')forms.ejercicio(btn.dataset.year);
  else if(a==='nuevo-ejercicio')forms.nuevoEjercicio();
  else if(a==='cerrar'||a==='reabrir')forms.cierre(r,a==='reabrir');
  else if(a==='config'){estado.ordenEdicion=null;estado.edicionReal=null;if(estado.pantalla!=='config'){estado.ejercicioConfig=Number(estado.mes.slice(0,4));estado.mesConfig=Number(estado.mes.slice(5,7));}estado.pantalla='config';estado.seccion=btn.dataset.section||'';estado.mostrarFueraVigencia=false;render();window.scrollTo(0,0);}
  else if(a==='exportar')exportar();
  else if(a==='recargar')await actualizar();
  else if(a==='salir'){estado.ordenEdicion=null;await logout();estado.datos=null;estado.pantalla='inicio';renderLogin();}
 }catch(err){console.error(err);notificar(err.message||'No se pudo realizar la acción.');}
});
app.addEventListener('submit',async e=>{
 const form=e.target;
 if(form.matches('[data-previsto-traspaso-form]')){
  e.preventDefault();const boton=form.querySelector('button[type=submit]'),error=form.querySelector('.form-error');
  if(boton.disabled)return;boton.disabled=true;error.textContent='';boton.textContent='Guardando…';
  try{
   const edicion=estado.edicionReal,r=resumenMes(estado.datos,estado.mes),direccion=form.dataset.direccion,raw=String(new FormData(form).get('importe')??'').trim(),importe=Number(raw.replace(',','.'));
   if(r.cerrado||r.mes!==form.dataset.month||!['ahorro','entrada'].includes(direccion))throw new Error('No se puede modificar este presupuesto.');
   if(!raw||!Number.isFinite(importe)||importe<0||importe>9999999999.99)throw new Error('Introduce un importe previsto válido.');
   await rpc('ajustar_presupuesto_traspaso_mensual',{p_mes:r.mes,p_tipo:direccion,p_importe_previsto:Math.round(importe*100)/100});
   cerrarEdicionGuardada(estado,r.mes,edicion);
   await actualizar('Presupuesto mensual actualizado');
  }catch(err){error.textContent=err.message||'No se pudo guardar el previsto.';boton.disabled=false;boton.textContent='Guardar previsto';}
  return;
 }
 if(form.matches('[data-previsto-form]')){
  e.preventDefault();const boton=form.querySelector('button[type=submit]'),error=form.querySelector('.form-error');
  if(boton.disabled)return;boton.disabled=true;error.textContent='';boton.textContent='Guardando…';
  try{
   const edicion=estado.edicionReal,r=resumenMes(estado.datos,estado.mes),p=r.partidas.find(v=>v.id_partida===form.dataset.id),raw=String(new FormData(form).get('importe')??'').trim(),importe=Number(raw.replace(',','.'));
   if(!p||r.cerrado||r.mes!==form.dataset.month)throw new Error('No se puede modificar este presupuesto.');
   if(!raw||!Number.isFinite(importe)||importe<0)throw new Error('Introduce un importe previsto válido.');
   await rpc('ajustar_presupuesto_mensual',{p_ejercicio:Number(r.mes.slice(0,4)),p_mes:Number(r.mes.slice(5,7)),p_id_partida:p.id_partida,p_importe_previsto:Math.round(importe*100)/100});
   cerrarEdicionGuardada(estado,r.mes,edicion);
   await actualizar('Presupuesto mensual actualizado');
  }catch(err){error.textContent=err.message||'No se pudo guardar el previsto.';boton.disabled=false;boton.textContent='Guardar previsto';}
  return;
 }
 if(!form.matches('[data-real-form]'))return;
 e.preventDefault();
 const boton=form.querySelector('button[type=submit]'),error=form.querySelector('.form-error');
 if(boton.disabled)return;boton.disabled=true;error.textContent='';boton.textContent='Guardando…';
 try{
  const r=resumenMes(estado.datos,estado.mes),p=r.partidas.find(v=>v.id_partida===form.dataset.id),fd=new FormData(form);
  const {id,body}=datosReal(r,p,estado.datos.cuentas,form.dataset.movimiento||null,{importe:fd.get('importe'),cuenta:fd.get('cuenta'),fecha:fd.get('fecha')},today(),form.dataset.modo||'editar');
  if(id)await update('movimientos',id,body);else await insert('movimientos',body);
  if(estado.mes===r.mes&&estado.pantalla==='presupuesto'){estado.ultimoReal=p.id_partida;estado.edicionReal=null;}
  await actualizar('Importe real guardado');
 }catch(err){error.textContent=err.message||'No se pudo guardar el real.';boton.disabled=false;boton.textContent='Guardar real';}
});
window.addEventListener('online',()=>{if(getSession())actualizar('Conexión restablecida');});
window.addEventListener('offline',()=>{if(estado.datos)render();});
if(getSession())actualizar();else renderLogin();
if('serviceWorker' in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
