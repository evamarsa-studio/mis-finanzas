import {esc,monthName} from '../../utilidades/formato.js';
import {estadisticasGastos,distribucionGastos} from './calculos.js';
import {selector,dinero,porcentaje,pestanas} from './componentes.js';

const paleta=['#356784','#238277','#c99a45','#9878ad','#d67b6e','#537da4','#79a57b','#986a55','#8794b9','#b07693','#468e99','#b2a25f','#70847b','#a67f9c'];
const colorCategoria=i=>paleta[i]||'hsl('+Math.round((i*137.508)%360)+' 43% 48%)';
export function quesito(categorias,total){
 if(!total||!categorias.length)return '';
 let offset=0;
 const segmentos=categorias.map((c,i)=>{
  const p=Math.max(0,c.porcentajeDistribucion),inicio=offset;offset+=p;
  return '<circle cx="90" cy="90" r="64" pathLength="100" fill="none" stroke="'+colorCategoria(i)+'" stroke-width="36" stroke-dasharray="'+p+' '+Math.max(0,100-p)+'" stroke-dashoffset="'+(-inicio)+'" transform="rotate(-90 90 90)"><title>'+esc(c.nombre+': '+dinero(c.valor)+' · '+porcentaje(p))+'</title></circle>';
 }).join('');
 return '<div class="analitica-quesito" role="img" aria-label="'+esc('Distribución del gasto total de '+dinero(total))+'"><svg viewBox="0 0 180 180" aria-hidden="true"><circle cx="90" cy="90" r="64" fill="none" stroke="#edf1f2" stroke-width="36"/>'+segmentos+'</svg><div class="analitica-quesito-centro"><span>Total</span><strong>'+dinero(total)+'</strong></div></div>';
}
export function vistaEstadisticas(meses,filtros,universo=meses,periodo='anio'){
 const t=estadisticasGastos(meses,filtros,universo),dist=distribucionGastos(t,filtros.metrica),real=dist.metrica==='real';
 const etiquetaPeriodo=periodo==='mes'&&meses[0]?monthName(meses[0].mes):'Año '+(universo[0]?.mes.slice(0,4)||'');
 const filtrado=t.grupo!=='todos'||t.subgrupo!=='todos'||t.partida!=='todos',conQuesito=t.nivel!=='partidas';
 const lista=dist.categorias.map((c,i)=>'<div class="analitica-categoria analitica-distribucion-fila"><div class="analitica-categoria-titulo">'+(conQuesito?'<i class="analitica-color" style="background:'+colorCategoria(i)+'" aria-hidden="true"></i>':'')+'<strong>'+esc(c.nombre)+'</strong><b>'+dinero(c.valor)+'</b></div>'
 +(conQuesito?'':'<div class="analitica-barra" role="img" aria-label="'+esc(c.nombre+': '+porcentaje(c.porcentajeDistribucion))+'"><span style="width:'+Math.min(100,Math.max(0,c.porcentajeDistribucion))+'%"></span></div>')
 +'<div class="analitica-categoria-meta"><span>'+porcentaje(c.porcentajeDistribucion)+'</span>'+(real?'<span>'+c.cantidad+' mov.</span>':'')+'</div></div>').join('');
 // El porcentaje de un filtro se calcula sobre el total general del MISMO periodo.
 const totalSinFiltro=real?t.total:estadisticasGastos(meses,{},universo).previsto;
 const textoFiltro=filtrado&&totalSinFiltro>0?' · '+porcentaje((dist.total||0)/totalSinFiltro*100)+' del gasto '+(real?'real':'previsto')+' total':'';
 return pestanas([['real','Gasto real'],['previsto','Gasto previsto']],dist.metrica,'analitica-metrica','analitica-tipos')
 +'<article class="card analitica-card analitica-consumo-total"><span class="eyebrow">'+esc((real?'Gasto real registrado':'Presupuesto de gastos')+' · '+etiquetaPeriodo)+'</span><strong class="amount">'+dinero(dist.total)+'</strong><small>'+esc((real?(t.observados?t.cantidad+' movimientos registrados':'Sin registros todavía'):'Total previsto para '+(periodo==='mes'?'el mes':'el año'))+textoFiltro)+'</small></article>'
 +'<article class="card analitica-card analitica-filtros">'+selector('analitica-grupo','Grupo',[['todos','Todos los grupos'],...t.grupos],t.grupo)+selector('analitica-subgrupo','Subgrupo',[['todos','Todos los subgrupos'],...t.subgrupos],t.subgrupo)+selector('analitica-partida','Partida',[['todos','Todas las partidas'],...t.partidas],t.partida)+'</article>'
 +pestanas([['grupos','Grupos'],['subgrupos','Subgrupos'],['partidas','Partidas']],t.nivel,'analitica-nivel','analitica-tipos')
 +'<article class="card analitica-card"><h3 class="analitica-periodo-titulo">Distribución '+(real?'del gasto real':'del presupuesto')+'</h3><div class="analitica-distribucion '+(conQuesito?'con-quesito':'')+'">'+(conQuesito?quesito(dist.categorias,dist.total):'')+'<div class="analitica-distribucion-lista">'+(lista||'<p class="empty">'+(real?'No hay gastos registrados en este periodo.':'No hay gastos previstos para esta selección.')+'</p>')+'</div></div></article>'
 +'<p class="footer-note">Los porcentajes se calculan sobre el total '+(real?'real':'previsto')+' de la selección. Los traspasos y el ahorro no son gastos.</p>';
}
