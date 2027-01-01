import {euro,esc,signed,shortMonth} from '../../utilidades/formato.js';
export const dinero=n=>n==null?'—':euro(n||0);
export const tono=n=>n<0?'negative':n>0?'positive':'';
export const diferencia=n=>n==null?'—':signed(n||0);
export const porcentaje=n=>new Intl.NumberFormat('es-ES',{maximumFractionDigits:1}).format(n)+' %';
export function metrica(titulo,valor,clase='',detalle=''){
 return '<div class="analitica-metrica '+clase+'"><span>'+esc(titulo)+'</span><strong>'+esc(valor)+'</strong>'+(detalle?'<small>'+esc(detalle)+'</small>':'')+'</div>';
}
export function selector(id,titulo,opciones,valor){
 return '<label class="analitica-selector">'+esc(titulo)+'<select id="'+id+'">'+opciones.map(([v,n])=>'<option value="'+esc(v)+'" '+(String(v)===String(valor)?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></label>';
}
export function pestanas(items,estado,accion,clase=''){
 return '<div class="subtabs '+clase+'">'+items.map(([v,n])=>'<button type="button" class="'+(v===estado?'active':'')+'" aria-pressed="'+(v===estado)+'" data-action="'+accion+'" data-value="'+esc(v)+'">'+esc(n)+'</button>').join('')+'</div>';
}
export function tablaComparacion(filas){
 return '<div class="tablewrap analitica-tabla"><table class="budget-table"><thead><tr><th>Mes</th><th>Previsto</th><th>Real</th><th>Desv.</th></tr></thead><tbody>'+filas.map(f=>'<tr><td>'+esc(shortMonth(f.mes))+(f.real!==null&&!f.cerrado?' <small>*</small>':'')+'</td><td>'+dinero(f.previsto)+'</td><td>'+dinero(f.real)+'</td><td class="'+tono(f.desviacion)+'">'+diferencia(f.desviacion)+'</td></tr>').join('')+'</tbody></table></div>';
}
export function notaDesviacion(provisional,observados,anual,comparable){
 return '<p class="muted small analitica-nota">'+(!observados?'Todavía no hay meses observados en este periodo.':(anual?'Previsto de los meses transcurridos: '+dinero(comparable)+'. ':'')+(provisional?'* Mes abierto: desviación provisional.':''))+'</p>';
}
export const colores={previsto:'#547e9a',real:'#19806c',desviacion:'#bc3541',proyeccion:'#547e9a',plan:'#9daeb7'};
