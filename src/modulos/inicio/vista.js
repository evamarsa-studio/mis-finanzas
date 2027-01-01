import {euro,esc,monthOf,today,signed} from '../../utilidades/formato.js';
const colorImporte=(v,destacar=false)=>v<0?'negative':v>0&&destacar?'positive':'';
const progreso=r=>{const porc=r.previsto?Math.min(100,r.real/r.previsto*100):r.real?100:0;return '<div class="row"><span class="strong">'+esc(r.partida)+'</span><span class="'+colorImporte(r.previsto-r.real,true)+' strong">'+euro(r.previsto-r.real)+'</span></div><div class="progress"><span style="width:'+porc+'%"></span></div><div class="muted small">'+euro(r.real)+' gastados de '+euro(r.previsto)+'</div>';};
// Los gastos se muestran con signo menos, manteniendo sus magnitudes originales en los cálculos.
const salida=v=>v===0?0:-v;
const totalResumen=(nombre,total,real)=>'<div class="resumen-detalle"><div class="resumen-total"><span>'+nombre+'</span><strong class="'+colorImporte(total,true)+'">'+euro(total)+'</strong></div>'+(real==null?'':'<div class="resumen-real"><span>Real registrado:</span><span class="'+colorImporte(real,true)+'">'+euro(real)+'</span></div>')+'</div>';
const linea=(nombre,importe,rol='')=>'<div class="row"><span>'+nombre+'</span><strong class="'+(rol==='objetivo'&&importe>0?'objetivo':colorImporte(importe,rol==='aporte'))+'">'+euro(importe)+'</strong></div>';
const claseTotal=v=>'total-destacado '+(v<0?'total-negativo':v>0?'total-positivo':'total-neutro');
export function vistaInicio(r,selectorMes=''){
 const futuro=r.futuro??r.mes>monthOf(today());
 const resultado=r.entradasTotales-r.salidasTotales;
 const gastos=r.gastosReales+r.gastosPendientes;
 const ahorroSalida=r.salidasAhorroPagos||0,otrasSalidas=(r.traspasosSalidaTotal||0)-ahorroSalida;
 const ajusteDirecto=r.extrasDirectos||0;
 const pagosUnicos=r.cuentas.filter(c=>c.tipo==='pagos').length===1;
 const cards=r.cuentas.map(c=>{
  const proyectarPagos=futuro&&c.tipo==='pagos'&&pagosUnicos;
  const saldo=proyectarPagos?r.pagosPrevistos:c.saldo;
  const nota=proyectarPagos?'Previsto antes de gastos':c.tipo==='ahorro'?'Saldo real registrado':futuro?'Saldo registrado':'Saldo a la fecha';
  return '<article class="card account '+(c.tipo==='ahorro'?'saving':'payments')+'"><span class="eyebrow">'+esc(c.nombre)+' '+esc(c.identificador||'')+'</span><strong class="amount '+colorImporte(saldo)+'">'+euro(saldo)+'</strong><span class="muted small">'+nota+'</span></article>';
 }).join('');
 const disfrute=r.partidas.filter(p=>p.grupo==='Disfrute'||p.partida==='Otros gastos'||p.partida==='Otros gastos de pagos');
 return '<section class="inicio-cabecera" aria-label="Cuentas del mes">'+selectorMes+'<div class="grid">'+cards+'</div></section>'+(futuro?'<p class="notice">Mes futuro · Pagos previstos y ahorro real registrado.</p>':'')
 +'<article class="card hero '+(r.dineroLibre<0?'negative':'')+'"><div class="pending-line"><span>Gastos pendientes de pago</span><b>'+euro(r.gastosPendientes)+'</b></div><div class="eyebrow">Dinero libre del mes</div><div class="amount">'+euro(r.dineroLibre)+'</div>'+(!futuro&&r.ingresosPendientes>0?'<div class="muted small">Con el saldo registrado: '+euro(r.disponibleRegistrado)+'</div>':'')+'<button class="hero-action" data-action="pendientes">Ver desglose de pendientes <span>›</span></button></article>'
 +'<h2 class="section">Disfrute y otros gastos</h2><article class="card">'+(disfrute.map(progreso).join('')||'<div class="empty">Sin partidas de disfrute</div>')+'</article>'
 +'<h2 class="section">Ahorro del mes</h2><article class="card ahorro-resumen"><div class="ahorro-detalles">'+linea(r.ahorroAjustado?'Objetivo de este mes':'Objetivo habitual',r.ahorroAjustado?r.objetivoAhorroMes:r.objetivo,'objetivo')+linea('Aportado realmente',r.aportado,'aporte')+linea('Retirado del ahorro',r.retirado?-r.retirado:0)+'</div><div class="ahorro-destacado '+claseTotal(r.ahorroNeto)+'"><span>Ahorro neto real</span><strong class="'+colorImporte(r.ahorroNeto,true)+'">'+euro(r.ahorroNeto)+'</strong></div></article>'
 +'<h2 class="section">Resumen del mes</h2><article class="card resumen-mes"><div class="resumen-detalles">'+totalResumen('Total ingresos',r.entradasTotales,r.entradasRegistradas)+totalResumen('Total gastos',salida(gastos),salida(r.gastosReales))+totalResumen('Aportación al ahorro',salida(ahorroSalida))+(otrasSalidas?totalResumen('Traspasos a otras cuentas',-otrasSalidas):'')+(ajusteDirecto?totalResumen('Ingresos directos en ahorro',-ajusteDirecto):'')+'</div><div class="resumen-total resultado '+claseTotal(resultado)+'"><span>Resultado del mes</span><strong class="'+colorImporte(resultado,true)+'">'+euro(resultado)+'</strong></div>'+(!futuro&&r.saldoInicioPagos?'<div class="saldo-inicial-nota"><span>Saldo inicial de pagos</span><strong class="'+colorImporte(r.saldoInicioPagos)+'">'+signed(r.saldoInicioPagos)+'</strong></div>':'')+'<p class="muted small resumen-nota">Los ingresos incluyen los traspasos recibidos en pagos. Las aportaciones al ahorro se restan solo cuando se registran. El dinero libre incluye además el saldo inicial de pagos.</p><button class="secondary wide" data-action="nav" data-tab="presupuesto">Ver presupuesto completo</button></article>';
}
