import {euro,esc,monthOf,today} from '../../utilidades/formato.js';
const progreso=r=>{const porc=r.previsto?Math.min(100,r.real/r.previsto*100):r.real?100:0;return '<div class="row"><span class="strong">'+esc(r.partida)+'</span><span class="'+(r.previsto-r.real<0?'negative':'positive')+' strong">'+euro(r.previsto-r.real)+'</span></div><div class="progress"><span style="width:'+porc+'%"></span></div><div class="muted small">'+euro(r.real)+' gastados de '+euro(r.previsto)+'</div>';};
const linea=(nombre,importe,clase='')=>'<div class="row"><span>'+nombre+'</span><strong class="'+clase+'">'+euro(importe)+'</strong></div>';
export function vistaInicio(r,ahorroProyectado=null){
 const futuro=r.futuro??r.mes>monthOf(today());
 const resultado=r.entradasTotales-r.salidasTotales;
 const pagosUnicos=r.cuentas.filter(c=>c.tipo==='pagos').length===1,ahorroUnico=r.cuentas.filter(c=>c.tipo==='ahorro').length===1;
 const cards=r.cuentas.map(c=>{
  const proyectarPagos=futuro&&c.tipo==='pagos'&&pagosUnicos;
  const proyectarAhorro=futuro&&c.tipo==='ahorro'&&ahorroUnico&&ahorroProyectado!==null;
  const saldo=proyectarPagos?r.pagosPrevistos:proyectarAhorro?ahorroProyectado:c.saldo;
  const nota=proyectarPagos?'Previsto antes de gastos':proyectarAhorro?'Previsión a fin de mes':futuro?'Saldo registrado':'Saldo a la fecha';
  return '<article class="card account '+(c.tipo==='ahorro'?'saving':'payments')+'"><span class="eyebrow">'+esc(c.nombre)+' '+esc(c.identificador||'')+'</span><strong class="amount">'+euro(saldo)+'</strong><span class="muted small">'+nota+'</span></article>';
 }).join('');
 const disfrute=r.partidas.filter(p=>p.grupo==='Disfrute'||p.partida==='Otros gastos'||p.partida==='Otros gastos de pagos');
 return (futuro?'<p class="notice">Mes futuro · Previsión, no saldo bancario real.</p>':'')+'<div class="grid">'+cards+'</div>'
 +'<article class="card hero '+(r.dineroLibre<0?'negative':'')+'"><div class="pending-line"><span>Gastos pendientes de pago</span><b>'+euro(r.gastosPendientes)+'</b></div><div class="eyebrow">Dinero libre del mes</div><div class="amount">'+euro(r.dineroLibre)+'</div>'+(!futuro&&r.ingresosPendientes>0?'<div class="muted small">Con el saldo registrado: '+euro(r.disponibleRegistrado)+'</div>':'')+'<button class="hero-action" data-action="pendientes">Ver desglose de pendientes <span>›</span></button></article>'
 +'<h2 class="section">Disfrute y otros gastos</h2><article class="card">'+(disfrute.map(progreso).join('')||'<div class="empty">Sin partidas de disfrute</div>')+'</article>'
 +'<h2 class="section">Ahorro del mes</h2><article class="card ahorro-resumen"><div class="ahorro-detalles">'+linea('Objetivo habitual del mes',r.objetivo)+linea('Aportado realmente',r.aportado,'positive')+linea('Retirado del ahorro',r.retirado,'negative')+'</div><div class="ahorro-destacado"><span>Ahorro neto real</span><strong class="'+(r.ahorroNeto<0?'negative':'positive')+'">'+euro(r.ahorroNeto)+'</strong></div></article>'
 +'<h2 class="section">Resumen del mes</h2><article class="card resumen-mes"><div class="resumen-total"><span>Total ingresos</span><strong class="positive">'+euro(r.entradasTotales)+'</strong></div><div class="muted small">Real registrado: '+euro(r.entradasRegistradas)+'</div><div class="divider"></div><div class="resumen-total"><span>Total gastos</span><strong class="negative">'+euro(r.salidasTotales)+'</strong></div><div class="muted small">Real registrado: '+euro(r.salidasRegistradas)+'</div>'+(r.reservaAhorro>0?'<div class="row muted small"><span>Incluye traspaso previsto a ahorro</span><strong class="negative">'+euro(-r.reservaAhorro)+'</strong></div>':'')+'<div class="divider"></div><div class="resumen-total"><span>Resultado del mes</span><strong class="'+(resultado<0?'negative':'positive')+'">'+euro(resultado)+'</strong></div><p class="muted small resumen-nota">Los totales incluyen lo ya registrado y lo que queda previsto del mes, incluidos los traspasos de ahorro realizados y previstos.</p><button class="secondary wide" data-action="nav" data-tab="presupuesto">Ver presupuesto completo</button></article>';
}
