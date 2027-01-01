import {esc} from '../../utilidades/formato.js';
export function vistaCatalogo(datos){
 const grupos=datos.grupos_partidas||[],subtipos=datos.subtipos_partidas||[];
 return [['ingreso','Ingresos'],['gasto','Gastos']].map(([tipo,titulo])=>{
  const filas=grupos.filter(g=>g.tipo===tipo).sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
  return '<h3 class="section presupuesto-tipo">'+titulo+'</h3>'+filas.map(g=>{
   const lista=subtipos.filter(s=>s.tipo===g.tipo&&s.grupo===g.nombre).sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
   const total=datos.partidas.filter(p=>p.tipo===g.tipo&&p.grupo===g.nombre).length;
   return '<article class="card compact"><div class="row"><div><strong>'+esc(g.nombre)+'</strong><div class="muted small">'+total+' partidas</div></div><button class="text" data-action="nuevo-subtipo" data-tipo="'+g.tipo+'" data-grupo="'+esc(g.nombre)+'">＋ Subtipo</button></div>'+lista.map(s=>'<div class="tx-line"><div><div class="tx-title">'+esc(s.nombre)+'</div><small>'+(s.activa?'Activo':'Inactivo')+'</small></div><button class="text" data-action="editar-subtipo" data-id="'+esc(s.id)+'">Editar</button></div>').join('')+(lista.length?'':'<p class="muted small">Sin subtipos</p>')+'</article>';
  }).join('')+(filas.length?'':'<p class="muted small">Sin grupos</p>')+'<button class="secondary wide" data-action="nuevo-grupo" data-tipo="'+tipo+'">＋ Nuevo grupo de '+titulo.toLowerCase()+'</button>';
 }).join('');
}
