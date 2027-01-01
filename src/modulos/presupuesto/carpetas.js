import {euro,esc} from '../../utilidades/formato.js';
import {icon} from '../../componentes/iconos.js';
import {claveSeccionSubgrupo,nombreSeccionSubgrupo} from './orden.js';

export const claveCarpetaPresupuesto=(grupo,subgrupo=null)=>'presupuesto:'+JSON.stringify(subgrupo===null?[grupo]:[grupo,subgrupo]);
const importe=(filas,filtro)=>filas.reduce((s,p)=>s+(filtro==='pendientes'?Number(p.restante)||0:Number(p.previsto)||0),0);
const total=(valor,filtro)=>'<span class="carpeta-total"><small>'+(filtro==='pendientes'?'Pendiente':'Previsto')+'</small><b>'+euro(valor)+'</b></span>';

// El total de cada carpeta resume las filas visibles, también al plegarla.
export function carpetaPresupuesto({grupo,titulo,valor,filtro,contenido,controles='',cerradas=new Set(),forzarAbierta=false}){
 const clave=claveCarpetaPresupuesto(grupo),abierta=forzarAbierta||!cerradas.has(clave);
 return '<article class="card compact presupuesto-carpeta'+(controles?' con-controles':'')+'"><details class="carpeta-grupo" data-carpeta="'+esc(clave)+'" '+(abierta?'open':'')+'><summary class="carpeta-cabecera">'+icon('chevron')+icon('folder')+'<h3 class="group-title">'+esc(titulo)+'</h3>'+total(valor,filtro)+'</summary><div class="carpeta-contenido">'+contenido+'</div></details>'+(controles?'<div class="carpeta-controles">'+controles+'</div>':'')+'</article>';
}

export function contenidoSubgrupos(grupo,filas,filtro,renderFila,cerradas=new Set(),idEditado=null){
 const agrupadas=new Map();
 filas.forEach((p,i)=>{
  const clave=claveSeccionSubgrupo(p);
  if(!agrupadas.has(clave))agrupadas.set(clave,{titulo:nombreSeccionSubgrupo(p)||'Sin subgrupo',filas:[],html:[]});
  const sub=agrupadas.get(clave);sub.filas.push(p);sub.html.push(renderFila(p,i));
 });
 // No añadimos una carpeta vacía de clasificación cuando ninguna partida tiene subgrupo.
 if(agrupadas.size===1&&agrupadas.has('sin-subgrupo'))return agrupadas.get('sin-subgrupo').html.join('');
 return [...agrupadas].map(([sub,d])=>{
  const clave=claveCarpetaPresupuesto(grupo,sub),abierta=d.filas.some(p=>idEditado&&p.id_partida===idEditado)||!cerradas.has(clave);
  return '<details class="carpeta-subgrupo" data-carpeta="'+esc(clave)+'" '+(abierta?'open':'')+'><summary>'+icon('chevron')+icon('folder')+'<span class="carpeta-subtitulo">'+esc(d.titulo)+'</span>'+total(importe(d.filas,filtro),filtro)+'</summary><div class="carpeta-subcontenido">'+d.html.join('')+'</div></details>';
 }).join('');
}
export const totalCarpeta=importe;
