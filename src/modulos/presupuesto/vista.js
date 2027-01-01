import {euro,esc,signed,monthOf,today} from '../../utilidades/formato.js';
import {editorReal} from './real.js';
export function vistaPresupuesto(r,filtro,edicion=null,cuentas=[],ultimoReal=null){
 const filtros=[['todo','Todas'],['pendientes','Pendientes'],['disfrute','Disfrute']];
 const tabs='<div class="subtabs">'+filtros.map(([id,n])=>'<button class="'+(filtro===id?'active':'')+'" data-action="filtro-presupuesto" data-value="'+id+'">'+n+'</button>').join('')+'</div>';
 const filas=r.partidas.filter(p=>(p.activa_maestro&&p.activa_ejercicio||p.cantidad||p.previsto>0) && (filtro==='pendientes'?p.tipo==='gasto'&&(p.restante>0||p.id_partida===ultimoReal):filtro==='disfrute'?p.grupo==='Disfrute'||p.partida==='Otros gastos'||p.partida==='Otros gastos de pagos':true));
 const grupos=[...new Set(filas.map(p=>p.grupo))];
 return '<div class="grid"><article class="card account payments"><span class="eyebrow">Gastos previstos</span><strong class="amount">'+euro(r.gastosPrevistos)+'</strong></article><article class="card account saving"><span class="eyebrow">Gastos pendientes</span><strong class="amount">'+euro(r.gastosPendientes)+'</strong></article></div>'
 +'<h2 class="section">Presupuesto del mes</h2>'+tabs+'<p class="muted guide">Editar registra o corrige el importe pagado. + añade otro importe.</p>'+(grupos.length?grupos.map(g=>'<article class="card compact"><h3 class="group-title">'+esc(g)+'</h3>'+filas.filter(p=>p.grupo===g).map(p=>{
 const realBloqueado=r.cerrado||r.mes>monthOf(today())?'disabled':'';
 const activo=edicion?.idPartida===p.id_partida;
 const extra=p.cantidad>0||p.previsto===0;
 const estado=p.cantidad?(p.es_recibo_fijo||p.restante===0?(p.tipo==='ingreso'?'Cobrado':'Pagado'):'Parcial'):null;
 const acciones='<button class="budget-real-btn" data-action="real-partida" data-id="'+p.id_partida+'" '+realBloqueado+' aria-expanded="'+activo+'" aria-label="Editar importe real de '+esc(p.partida)+'">Editar</button>'
 +(extra?'<button class="mini-add" data-action="real-partida" data-nuevo="1" data-id="'+p.id_partida+'" '+realBloqueado+' aria-label="Añadir otro importe de '+esc(p.partida)+'">＋</button>':'');
 return '<div class="budget-row"><div class="budget-head"><span class="budget-name-extra">'+esc(p.partida)+(p.origen==='manual'?'<span class="chip">Ajustado</span>':'')+(estado?'<span class="chip">'+estado+'</span>':'')+(p.id_partida===ultimoReal?'<span class="chip">Real guardado</span>':'')+'</span><div class="budget-actions">'+acciones+'</div></div><div class="budget-numbers"><div><small>Previsto</small><b>'+euro(p.previsto)+'</b></div><div><small>Real</small><b>'+(p.cantidad?euro(p.real):'—')+'</b></div><div><small>Desv.</small><b class="'+(p.desviacionCent<0?'negative':'positive')+'">'+(p.cantidad||r.cerrado?signed(p.desviacionCent):'—')+'</b></div><div><small>Pendiente</small><b>'+euro(p.restante)+'</b></div></div>'+(activo?editorReal(r,p,cuentas,edicion.idMovimiento,edicion.modo):'')+'</div>';
 }).join('')+'</article>').join(''):'<article class="card"><div class="empty">No hay partidas en este filtro.</div></article>')
 +'<p class="footer-note">Los extraordinarios tienen presupuesto cero: solo se registra el importe real cuando ocurren. Los tiques individuales se suman en el real.</p><button class="secondary wide" data-action="nav" data-tab="movimientos">Ver movimientos registrados</button><button class="secondary wide" data-action="config" data-section="mensual">Configurar presupuesto</button><button class="secondary wide" data-action="'+(r.cerrado?'reabrir':'cerrar')+'">'+(r.cerrado?'Reabrir mes':'Revisar y cerrar mes')+'</button>';
}
