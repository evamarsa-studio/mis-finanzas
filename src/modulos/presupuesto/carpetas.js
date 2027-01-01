import {euro,esc,signed} from '../../utilidades/formato.js';
import {icon} from '../../componentes/iconos.js';
import {ordenarSecciones} from './orden.js';

export const claveCarpetaPresupuesto=(grupo,subgrupo=null)=>'presupuesto:'+JSON.stringify(subgrupo===null?[grupo]:[grupo,subgrupo]);
const numero=v=>Number(v)||0;
// Las cifras de las carpetas son las sumas de sus partidas visibles.
// La desviación se suma solo cuando está informada en la fila (o al cierre).
export function totalCarpeta(filas,cerrado=false){
 return filas.reduce((s,p)=>{
  const previsto=numero(p.previsto),real=numero(p.real),restante=numero(p.restante);
  const desviacion=p.cantidad||cerrado?numero(p.desviacionCent??(p.tipo==='ingreso'?real-previsto:previsto-real)):null;
  return sumarTotales(s,{previsto,real,restante,desviacion});
 },{previsto:0,real:0,restante:0,desviacion:null});
}
export function sumarTotales(a,b){
 return {previsto:a.previsto+b.previsto,real:a.real+b.real,restante:a.restante+b.restante,desviacion:a.desviacion===null&&b.desviacion===null?null:numero(a.desviacion)+numero(b.desviacion)};
}
const total=t=>'<span class="carpeta-totales"><span><small>Previsto</small><b>'+euro(t.previsto)+'</b></span><span><small>Real</small><b>'+euro(t.real)+'</b></span><span><small>Desv.</small><b class="'+(t.desviacion<0?'negative':t.desviacion>0?'positive':'')+'">'+(t.desviacion===null?'—':signed(t.desviacion))+'</b></span><span><small>Pendiente</small><b>'+euro(t.restante)+'</b></span></span>';

// Los cuatro totales permanecen visibles aunque se pliegue la carpeta.
export function carpetaPresupuesto({grupo,titulo,totales,contenido,abiertas=new Set(),forzarAbierta=false}){
 const clave=claveCarpetaPresupuesto(grupo),abierta=forzarAbierta||abiertas.has(clave);
 return '<article class="card compact presupuesto-carpeta"><details class="carpeta-grupo" data-carpeta="'+esc(clave)+'" '+(abierta?'open':'')+'><summary class="carpeta-cabecera">'+icon('chevron')+icon('folder')+'<h3 class="group-title">'+esc(titulo)+'</h3>'+total(totales)+'</summary><div class="carpeta-contenido">'+contenido+'</div></details></article>';
}

export function contenidoSubgrupos(grupo,filas,filtro,renderSeccion,abiertas=new Set(),idEditado=null,edicionOrden=null,permitirOrden=true,cerrado=false){
 const secciones=ordenarSecciones(filas),agrupadas=new Map(secciones);
 // No añadimos una carpeta vacía de clasificación cuando ninguna partida tiene subgrupo.
 if(agrupadas.size===1&&agrupadas.has('sin-subgrupo'))return '<div class="partidas-directas">'+renderSeccion(agrupadas.get('sin-subgrupo').filas,'sin-subgrupo')+'</div>';
 const ordenando=edicionOrden?.modo==='carpetas',guardando=Boolean(edicionOrden?.guardando);
 const orden=ordenando?edicionOrden.ids.filter(k=>agrupadas.has(k)):secciones.map(([k])=>k);
 const controles=ordenando?'<div class="orden-controles"><button class="text" data-action="cancelar-orden" '+(guardando?'disabled':'')+'>Cancelar</button><button class="secondary" data-action="guardar-orden" '+(guardando?'disabled':'')+'>'+(guardando?'Guardando…':'Guardar')+'</button></div>':secciones.length>1&&permitirOrden?'<div class="carpeta-orden"><button class="text ordenar-grupo" data-action="ordenar-carpetas" data-grupo="'+esc(grupo)+'">Ordenar carpetas</button></div>':'';
 return controles+orden.map((sub,i)=>{
  const d=agrupadas.get(sub),clave=claveCarpetaPresupuesto(grupo,sub),abierta=edicionOrden?.subgrupo===sub||d.filas.some(p=>idEditado&&p.id_partida===idEditado)||abiertas.has(clave);
  const flechas=ordenando?'<div class="carpeta-mover" aria-label="Ordenar '+esc(d.titulo)+'">'+[-1,1].map(dir=>'<button class="budget-icon orden-flecha" data-action="mover-carpeta" data-id="'+esc(sub)+'" data-direccion="'+dir+'" '+(guardando||(dir===-1?i===0:i===orden.length-1)?'disabled':'')+' aria-label="'+(dir===-1?'Subir ':'Bajar ')+esc(d.titulo)+'">'+(dir===-1?'↑':'↓')+'</button>').join('')+'</div>':'';
  return '<div class="carpeta-bloque">'+flechas+'<details class="carpeta-subgrupo" data-carpeta="'+esc(clave)+'" '+(abierta?'open':'')+'><summary>'+icon('chevron')+icon('folder')+'<span class="carpeta-subtitulo">'+esc(d.titulo)+'</span>'+total(totalCarpeta(d.filas,cerrado))+'</summary><div class="carpeta-subcontenido">'+renderSeccion(d.filas,sub)+'</div></details></div>';
 }).join('');
}

