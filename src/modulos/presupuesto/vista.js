import {euro,esc,signed,monthOf,today} from '../../utilidades/formato.js';
import {editorReal,editorLapiz} from './real.js';
import {icon} from '../../componentes/iconos.js';
import {grupoVisual,ordenGrupo,ordenGrupoRapido,filasPresupuesto,mostrarAhorro,mostrarTraspaso} from './orden.js';
import {filaTraspasos,tarjetaAhorro} from './traspasos.js';
export {grupoVisual} from './orden.js';
const importeResumen=(v,gasto=false)=>{const n=Number(v)||0;return gasto&&n!==0?-n:n;};
function tarjetaResumen(titulo,previsto,real,pendiente,gasto=false){
 const fila=(etiqueta,valor,principal=false)=>{
  const cantidad=importeResumen(valor,gasto),clase=cantidad<0?'negative':cantidad>0?'positive':'';
  return '<div class="presupuesto-resumen-linea '+(principal?'presupuesto-resumen-principal':'')+'"><span>'+etiqueta+'</span><strong class="'+clase+'">'+euro(cantidad)+'</strong></div>';
 };
 return '<article class="card presupuesto-resumen '+(gasto?'resumen-gastos':'resumen-ingresos')+'"><h3>'+titulo+'</h3>'+fila('Previsto',previsto,true)+fila('Real',real)+fila(gasto?'Pend. de pago':'Pend. de cobro',pendiente)+'</article>';
}
function resultadoPrevisto(r){
 const inicial=importeResumen(r.ingresosPrevistos)-importeResumen(r.gastosPrevistos);
 // El plan original no cambia; en meses abiertos también se incorpora lo registrado.
 const actualizado=r.futuro||r.entradasTotales==null||r.salidasTotales==null?inicial:importeResumen(r.entradasTotales)-importeResumen(r.salidasTotales);
 const importe=actualizado,distinto=actualizado!==inicial;
 const color=importe<0?'negative':importe>0?'positive':'';
 const tono=importe<0?'total-negativo':importe>0?'total-positivo':'total-neutro';
 const titulo=r.cerrado?'Real':distinto?'Actualizado':'Previsto';
 return '<article class="card presupuesto-resultado total-destacado '+tono+'" aria-label="Resultado '+titulo.toLowerCase()+' del mes"><h3>Resultado</h3><div class="presupuesto-resumen-linea presupuesto-resumen-principal"><span>'+titulo+'</span><strong class="'+color+'">'+euro(importe)+'</strong></div>'+(distinto?'<div class="presupuesto-resumen-linea"><span title="Presupuesto original, sin traspasos ni ajustes reales">Inicial</span><strong class="'+(inicial<0?'negative':inicial>0?'positive':'')+'">'+euro(inicial)+'</strong></div>':'')+'</article>';
}
export function vistaPresupuesto(r,filtro,edicion=null,cuentas=[],ultimoReal=null,ordenEdicion=null,busqueda='',categoria='todos'){
 const filtros=[['todo','Todas'],['pendientes','Pendientes'],['rapido','Registro rápido']];
 const tabs='<div class="subtabs">'+filtros.map(([id,n])=>'<button class="'+(filtro===id?'active':'')+'" data-action="filtro-presupuesto" data-value="'+id+'">'+n+'</button>').join('')+'</div>';
 const gruposBase=['Ingresos','Deuda','Gastos fijos','Disfrute','Gastos extraordinarios','Ahorro del mes'];
 const gruposExtra=[...new Set(r.partidas.map(grupoVisual))].filter(g=>g&&!gruposBase.includes(g));
 const categorias=[['todos','Todos los grupos'],['gastos','Todos los gastos'],...gruposBase.concat(gruposExtra).map(g=>[g,g])];
 const buscar='<div class="presupuesto-busqueda"><input type="search" id="buscar-partida" aria-label="Buscar partida" placeholder="Buscar partida…" value="'+esc(busqueda)+'"><select id="categoria-partida" aria-label="Filtrar por grupo">'+categorias.map(([v,n])=>'<option value="'+esc(v)+'" '+(categoria===v?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></div>';
 return '<div class="presupuesto-pantalla"><div class="grid presupuesto-resumen-grid">'+tarjetaResumen('Ingresos',r.ingresosPrevistos,r.entradasRegistradas??r.ingresosReales,r.ingresosPendientes)+tarjetaResumen('Gastos',r.gastosPrevistos,r.gastosReales,r.gastosPendientes,true)+resultadoPrevisto(r)+'</div><h2 class="section presupuesto-titulo">Presupuesto del mes</h2>'+tabs+buscar+'<div class="budget-legend"><span>'+icon('coins')+' Registrar pago o cobro</span><span>'+icon('pencil')+' Editar partida</span></div><div id="partidas-presupuesto">'+vistaPartidasPresupuesto(r,filtro,edicion,cuentas,ultimoReal,ordenEdicion,busqueda,categoria)+'</div><button class="secondary wide" data-action="config" data-section="mensual">Configurar presupuesto</button><button class="secondary wide" data-action="'+(r.cerrado?'reabrir':'cerrar')+'">'+(r.cerrado?'Reabrir mes':'Revisar y cerrar mes')+'</button></div>';
}
export function vistaPartidasPresupuesto(r,filtro,edicion=null,cuentas=[],ultimoReal=null,ordenEdicion=null,busqueda='',categoria='todos'){
 const filas=filasPresupuesto(r,filtro,busqueda,categoria);
 const traspaso=mostrarTraspaso(filtro,busqueda,categoria),ahorro=mostrarAhorro(r,filtro,busqueda,categoria);
 const orden=filtro==='rapido'||filtro==='disfrute'?ordenGrupoRapido:ordenGrupo;
 const grupos=[...new Set([...filas.map(grupoVisual),...(traspaso?['Ingresos']:[])])].sort((a,b)=>orden(a)-orden(b));
 return (grupos.length?grupos.map(g=>{
 const grupo=filas.filter(p=>grupoVisual(p)===g);
 const ordenando=Boolean(ordenEdicion&&ordenEdicion.grupo===g);
 const guardando=Boolean(ordenEdicion?.guardando);
 const visibles=ordenando?ordenEdicion.ids.map(id=>grupo.find(p=>p.id_partida===id)).filter(Boolean):grupo;
 const controles=ordenando?'<div class="orden-controles"><button class="text" data-action="cancelar-orden" '+(guardando?'disabled':'')+'>Cancelar</button><button class="secondary" data-action="guardar-orden" '+(guardando?'disabled':'')+'>'+(guardando?'Guardando…':'Guardar')+'</button></div>':grupo.length>1&&!ordenEdicion?'<button class="text ordenar-grupo" data-action="ordenar-grupo" data-grupo="'+esc(g)+'">Ordenar</button>':'';
 return '<article class="card compact"><div class="budget-group-header"><h3 class="group-title">'+esc(g)+'</h3>'+controles+'</div>'+(ordenando?'<div class="muted small orden-ayuda">Sube o baja las partidas y guarda el orden.</div>':'')+visibles.map((p,i)=>{
 const realBloqueado=r.cerrado||r.mes>monthOf(today())?'disabled':'';
 const activo=Boolean(edicion&&edicion.idPartida===p.id_partida);
 const estado=p.cantidad?(p.es_recibo_fijo||p.restante===0?(p.tipo==='ingreso'?'Cobrado':'Pagado'):'Parcial'):null;
 const accionesNormales='<button class="budget-icon coin-btn" data-action="real-partida" data-modo="monedas" data-id="'+esc(p.id_partida)+'" '+realBloqueado+' aria-expanded="'+(activo&&edicion.modo==='monedas')+'" aria-label="Registrar '+(p.tipo==='ingreso'?'cobro':'pago')+' de '+esc(p.partida)+'">'+icon('coins')+'</button><button class="budget-icon pencil-btn" data-action="real-partida" data-modo="lapiz" data-id="'+esc(p.id_partida)+'" '+(r.cerrado?'disabled':'')+' aria-expanded="'+(activo&&edicion.modo==='lapiz')+'" aria-label="Editar partida '+esc(p.partida)+'">'+icon('pencil')+'</button>';
 const acciones=ordenando?[-1,1].map(d=>'<button class="budget-icon orden-flecha" data-action="mover-partida" data-direccion="'+d+'" data-id="'+esc(p.id_partida)+'" '+(guardando||(d===-1?i===0:i===visibles.length-1)?'disabled':'')+' aria-label="'+(d===-1?'Subir ':'Bajar ')+esc(p.partida)+'">'+(d===-1?'↑':'↓')+'</button>').join(''):accionesNormales;
 const editor=activo&&!ordenando?(edicion.modo==='lapiz'?editorLapiz(r,p,cuentas,edicion.idMovimiento):editorReal(r,p,cuentas,edicion.idMovimiento,edicion.modo)):'';
 return '<div class="budget-row"><div class="budget-head"><span class="budget-name-extra">'+esc(p.partida)+(p.origen==='manual'?'<span class="chip">Ajustado</span>':'')+(estado?'<span class="chip">'+estado+'</span>':'')+(p.id_partida===ultimoReal?'<span class="chip">Real guardado</span>':'')+'</span><div class="budget-actions">'+acciones+'</div></div><div class="budget-numbers"><div><small>Previsto</small><b>'+euro(p.previsto)+'</b></div><div><small>Real</small><b>'+(p.cantidad?euro(p.real):'—')+'</b></div><div><small>Desv.</small><b class="'+(p.cantidad||r.cerrado?p.desviacionCent<0?'negative':p.desviacionCent>0?'positive':'':'')+'">'+(p.cantidad||r.cerrado?signed(p.desviacionCent):'—')+'</b></div><div><small>Pendiente</small><b>'+euro(p.restante)+'</b></div></div>'+editor+'</div>';
  }).join('')+(traspaso&&g==='Ingresos'?filaTraspasos(r,'entrada',Boolean(ordenEdicion)):'')+'</article>';}).join(''):'')
 +(ahorro?tarjetaAhorro(r,Boolean(ordenEdicion)):'')+(!grupos.length&&!ahorro?'<article class="card"><div class="empty">No hay partidas en este filtro.</div></article>':'');
}
