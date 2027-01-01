import {euro,esc,signed,monthOf,today} from '../../utilidades/formato.js';
import {editorReal,editorLapiz} from './real.js';
import {icon} from '../../componentes/iconos.js';
// La agrupación visual no cambia las partidas, los importes ni sus reglas de registro.
export function grupoVisual(p){
 if(p.tipo==='ingreso')return 'Ingresos';
 if(p.grupo==='Fijos'||(p.grupo==='Variables'&&['Supermercado','Gasolina'].includes(p.partida)))return 'Gastos fijos';
 if(p.grupo==='Disfrute')return 'Disfrute';
 if(p.grupo==='Deuda')return 'Deuda';
 if(p.grupo==='Extraordinarios'||p.grupo==='Variables')return 'Gastos extraordinarios';
 return p.grupo;
}
const ordenGrupo=g=>({'Ingresos':0,'Gastos fijos':1,'Disfrute':2,'Deuda':4,'Gastos extraordinarios':5})[g]??3;
export function vistaPresupuesto(r,filtro,edicion=null,cuentas=[],ultimoReal=null){
 const filtros=[['todo','Todas'],['pendientes','Pendientes'],['disfrute','Disfrute']];
 const tabs='<div class="subtabs">'+filtros.map(([id,n])=>'<button class="'+(filtro===id?'active':'')+'" data-action="filtro-presupuesto" data-value="'+id+'">'+n+'</button>').join('')+'</div>';
 const filas=r.partidas.filter(p=>(p.activa_maestro&&p.activa_ejercicio||p.cantidad||p.previsto>0) && (filtro==='pendientes'?p.tipo==='gasto'&&p.restante>0:filtro==='disfrute'?p.tipo==='gasto'&&(p.grupo==='Disfrute'||p.grupo==='Variables'):true));
 const grupos=[...new Set(filas.map(grupoVisual))].sort((a,b)=>ordenGrupo(a)-ordenGrupo(b));
 return '<div class="grid"><article class="card account payments"><span class="eyebrow">Gastos previstos</span><strong class="amount">'+euro(r.gastosPrevistos)+'</strong></article><article class="card account saving"><span class="eyebrow">Gastos pendientes</span><strong class="amount">'+euro(r.gastosPendientes)+'</strong></article></div>'
 +'<h2 class="section">Presupuesto del mes</h2>'+tabs+'<div class="budget-legend"><span>'+icon('coins')+' Registrar pago o cobro</span><span>'+icon('pencil')+' Editar partida</span></div>'+(grupos.length?grupos.map(g=>'<article class="card compact"><h3 class="group-title">'+esc(g)+'</h3>'+filas.filter(p=>grupoVisual(p)===g).map(p=>{
 const realBloqueado=r.cerrado||r.mes>monthOf(today())?'disabled':'';
 const activo=edicion?.idPartida===p.id_partida;
 const estado=p.cantidad?(p.es_recibo_fijo||p.restante===0?(p.tipo==='ingreso'?'Cobrado':'Pagado'):'Parcial'):null;
 const acciones='<button class="budget-icon coin-btn" data-action="real-partida" data-modo="monedas" data-id="'+esc(p.id_partida)+'" '+realBloqueado+' aria-expanded="'+(activo&&edicion.modo==='monedas')+'" aria-label="Registrar '+(p.tipo==='ingreso'?'cobro':'pago')+' de '+esc(p.partida)+'">'+icon('coins')+'</button><button class="budget-icon pencil-btn" data-action="real-partida" data-modo="lapiz" data-id="'+esc(p.id_partida)+'" '+(r.cerrado?'disabled':'')+' aria-expanded="'+(activo&&edicion.modo==='lapiz')+'" aria-label="Editar partida '+esc(p.partida)+'">'+icon('pencil')+'</button>';
 const editor=activo?(edicion.modo==='lapiz'?editorLapiz(r,p,cuentas,edicion.idMovimiento):editorReal(r,p,cuentas,edicion.idMovimiento,edicion.modo)):'';
 return '<div class="budget-row"><div class="budget-head"><span class="budget-name-extra">'+esc(p.partida)+(p.origen==='manual'?'<span class="chip">Ajustado</span>':'')+(estado?'<span class="chip">'+estado+'</span>':'')+(p.id_partida===ultimoReal?'<span class="chip">Real guardado</span>':'')+'</span><div class="budget-actions">'+acciones+'</div></div><div class="budget-numbers"><div><small>Previsto</small><b>'+euro(p.previsto)+'</b></div><div><small>Real</small><b>'+(p.cantidad?euro(p.real):'—')+'</b></div><div><small>Desv.</small><b class="'+(p.cantidad||r.cerrado?p.desviacionCent<0?'negative':p.desviacionCent>0?'positive':'':'')+'">'+(p.cantidad||r.cerrado?signed(p.desviacionCent):'—')+'</b></div><div><small>Pendiente</small><b>'+euro(p.restante)+'</b></div></div>'+editor+'</div>';
 }).join('')+'</article>').join(''):'<article class="card"><div class="empty">No hay partidas en este filtro.</div></article>')
 +'<button class="secondary wide" data-action="config" data-section="mensual">Configurar presupuesto</button><button class="secondary wide" data-action="'+(r.cerrado?'reabrir':'cerrar')+'">'+(r.cerrado?'Reabrir mes':'Revisar y cerrar mes')+'</button>';
}
