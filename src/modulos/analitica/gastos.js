import {esc} from '../../utilidades/formato.js';
import {estadisticasGastos} from './calculos.js';
import {selector,metrica,dinero,diferencia,tono,porcentaje,notaDesviacion,pestanas} from './componentes.js';

export function vistaEstadisticas(meses,filtros,universo=meses){
 const t=estadisticasGastos(meses,filtros,universo);
 const lista=t.categorias.map(c=>{
  const n=t.observados?c.real:null;
  return '<div class="analitica-categoria"><div class="analitica-categoria-titulo"><strong>'+esc(c.nombre)+'</strong><b>'+dinero(n)+'</b></div><div class="analitica-barra" role="img" aria-label="'+esc(c.nombre+': '+(n===null?'sin real':porcentaje(c.porcentaje)+' del gasto filtrado'))+'"><span style="width:'+Math.min(100,Math.max(0,c.porcentaje))+'%"></span></div><div class="analitica-categoria-meta"><span>'+(n===null?'Sin real':porcentaje(c.porcentaje)+' · '+c.cantidad+' mov.')+'</span><span>Prev. '+dinero(c.previsto)+'</span><span class="'+tono(c.desviacion)+'">Desv. '+diferencia(c.desviacion)+'</span></div></div>';
 }).join('');
 const filtrado=t.grupo!=='todos'||t.subgrupo!=='todos'||t.partida!=='todos';
 return '<article class="card analitica-card analitica-filtros">'+selector('analitica-grupo','Grupo',[['todos','Todos los grupos'],...t.grupos],t.grupo)+selector('analitica-subgrupo','Subgrupo',[['todos','Todos los subgrupos'],...t.subgrupos],t.subgrupo)+selector('analitica-partida','Partida',[['todos','Todas las partidas'],...t.partidas],t.partida)+'</article>'
 +'<article class="card analitica-card"><div class="analitica-cifras tres">'+metrica('Gasto real',dinero(t.real))+metrica('Previsto',dinero(t.previsto),'objetivo')+metrica('Desviación',diferencia(t.desviacion),tono(t.desviacion))+'</div><div class="analitica-detalles">'+metrica('Movimientos',t.observados?String(t.cantidad):'—')+metrica('Media por mes',t.observados?dinero(Math.round(t.real/t.observados)):'—')+(filtrado?metrica('% del gasto total',t.observados?porcentaje(t.porcentaje):'—'):'')+'</div>'+notaDesviacion(t.provisional,t.observados,meses.length>1,t.comparable)+'</article>'
 +'<h2 class="section">¿En qué gasto?</h2>'+pestanas([['grupos','Grupos'],['subgrupos','Subgrupos'],['partidas','Partidas']],t.nivel,'analitica-nivel','analitica-tipos')
 +'<article class="card analitica-card">'+(lista||'<p class="empty">No hay gastos ni presupuestos para esta selección.</p>')+'</article><p class="footer-note">Ordenado por gasto real. Los porcentajes se calculan sobre los gastos del filtro seleccionado. Los traspasos y el ahorro no son gastos.</p>';
}
