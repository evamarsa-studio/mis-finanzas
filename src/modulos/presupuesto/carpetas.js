import {euro,esc} from '../../utilidades/formato.js';
import {icon} from '../../componentes/iconos.js';
import {ordenarSecciones} from './orden.js';

export const claveCarpetaPresupuesto=(grupo,subgrupo=null)=>'presupuesto:'+JSON.stringify(subgrupo===null?[grupo]:[grupo,subgrupo]);
const importe=(filas,filtro)=>filas.reduce((s,p)=>s+(filtro==='pendientes'?Number(p.restante)||0:Number(p.previsto)||0),0);
const total=(valor,filtro)=>'<span class="carpeta-total"><small>'+(filtro==='pendientes'?'Pendiente':'Previsto')+'</small><b>'+euro(valor)+'</b></span>';

// El total de cada carpeta resume las filas visibles, también al plegarla.
export function carpetaPresupuesto({grupo,titulo,valor,filtro,contenido,cerradas=new Set(),forzarAbierta=false}){
 const clave=claveCarpetaPresupuesto(grupo),abierta=forzarAbierta||!cerradas.has(clave);
 return '<article class="card compact presupuesto-carpeta"><details class="carpeta-grupo" data-carpeta="'+esc(clave)+'" '+(abierta?'open':'')+'><summary class="carpeta-cabecera">'+icon('chevron')+icon('folder')+'<h3 class="group-title">'+esc(titulo)+'</h3>'+total(valor,filtro)+'</summary><div class="carpeta-contenido">'+contenido+'</div></details></article>';
}

export function contenidoSubgrupos(grupo,filas,filtro,renderSeccion,cerradas=new Set(),idEditado=null,edicionOrden=null,permitirOrden=true){
 const secciones=ordenarSecciones(filas),agrupadas=new Map(secciones);
 // No añadimos una carpeta vacía de clasificación cuando ninguna partida tiene subgrupo.
 if(agrupadas.size===1&&agrupadas.has('sin-subgrupo'))return renderSeccion(agrupadas.get('sin-subgrupo').filas,'sin-subgrupo');
 const ordenando=edicionOrden?.modo==='carpetas',guardando=Boolean(edicionOrden?.guardando);
 const orden=ordenando?edicionOrden.ids.filter(k=>agrupadas.has(k)):secciones.map(([k])=>k);
 const controles=ordenando?'<div class="orden-controles"><button class="text" data-action="cancelar-orden" '+(guardando?'disabled':'')+'>Cancelar</button><button class="secondary" data-action="guardar-orden" '+(guardando?'disabled':'')+'>'+(guardando?'Guardando…':'Guardar')+'</button></div>':secciones.length>1&&permitirOrden?'<div class="carpeta-orden"><button class="text ordenar-grupo" data-action="ordenar-carpetas" data-grupo="'+esc(grupo)+'">Ordenar carpetas</button></div>':'';
 return controles+orden.map((sub,i)=>{
  const d=agrupadas.get(sub),clave=claveCarpetaPresupuesto(grupo,sub),abierta=edicionOrden?.subgrupo===sub||d.filas.some(p=>idEditado&&p.id_partida===idEditado)||!cerradas.has(clave);
  const flechas=ordenando?'<div class="carpeta-mover" aria-label="Ordenar '+esc(d.titulo)+'">'+[-1,1].map(dir=>'<button class="budget-icon orden-flecha" data-action="mover-carpeta" data-id="'+esc(sub)+'" data-direccion="'+dir+'" '+(guardando||(dir===-1?i===0:i===orden.length-1)?'disabled':'')+' aria-label="'+(dir===-1?'Subir ':'Bajar ')+esc(d.titulo)+'">'+(dir===-1?'↑':'↓')+'</button>').join('')+'</div>':'';
  return '<div class="carpeta-bloque">'+flechas+'<details class="carpeta-subgrupo" data-carpeta="'+esc(clave)+'" '+(abierta?'open':'')+'><summary>'+icon('chevron')+icon('folder')+'<span class="carpeta-subtitulo">'+esc(d.titulo)+'</span>'+total(importe(d.filas,filtro),filtro)+'</summary><div class="carpeta-subcontenido">'+renderSeccion(d.filas,sub)+'</div></details></div>';
 }).join('');
}
export const totalCarpeta=importe;
