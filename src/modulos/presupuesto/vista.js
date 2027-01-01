import {euro,esc,signed,monthOf,today} from '../../utilidades/formato.js';
import {editorReal,editorLapiz} from './real.js';
import {icon} from '../../componentes/iconos.js';
import {grupoVisual,etiquetaGrupoVisual,ordenGrupo,ordenGrupoRapido,filasPresupuesto,mostrarAhorro,mostrarTraspaso,opcionesSubgrupos} from './orden.js';
import {filaTraspasos} from './traspasos.js';
import {carpetaPresupuesto,contenidoSubgrupos,totalCarpeta} from './carpetas.js';
export {grupoVisual} from './orden.js';
const importeResumen=(v,gasto=false)=>{const n=Number(v)||0;return gasto&&n!==0?-n:n;};
function filaResumen(etiqueta,valor,principal=false){
 const clase=valor<0?'negative':valor>0?'positive':'';
 return '<div class="presupuesto-resumen-linea '+(principal?'presupuesto-resumen-principal':'')+'"><span>'+etiqueta+'</span><strong class="'+clase+'">'+euro(valor)+'</strong></div>';
}
function tarjetaResumen(titulo,total,previsto,real,pendiente,gasto=false){
 const fila=(etiqueta,valor,principal=false)=>filaResumen(etiqueta,importeResumen(valor,gasto),principal);
 return '<article class="card presupuesto-resumen '+(gasto?'resumen-gastos':'resumen-ingresos')+'"><h3>'+titulo+'</h3>'+fila('Total del mes',total,true)+fila('Previsto inicial',previsto)+fila(gasto?'Pagado':'Cobrado',real)+fila(gasto?'Pend. de pago':'Pend. de cobro',pendiente)+'</article>';
}
export function totalesCuadroMando(r){
 // El encabezado compara ingresos y gastos estimados del mes, no el plan inicial con el real.
 const ingresos=r.futuro?importeResumen(r.ingresosPresupuesto??r.ingresosPrevistos):importeResumen(r.entradasTotales??r.ingresosPrevistos);
 const gastos=r.futuro||r.gastosReales==null||r.gastosPendientes==null?importeResumen(r.gastosPrevistos):importeResumen(r.gastosReales)+importeResumen(r.gastosPendientes);
 const salidas=r.futuro?gastos:importeResumen(r.salidasTotales??gastos);
 return {ingresos,gastos,resultado:ingresos-salidas,otrasSalidas:salidas-gastos};
}
function tarjetaResultado(r,totales){
 const {resultado,otrasSalidas}=totales;
 const tono=resultado<0?'total-negativo':resultado>0?'total-positivo':'total-neutro';
 // Si hay dinero transferido fuera de pagos, se explica la diferencia respecto a ingresos menos gastos.
 const ahorro=r.salidasAhorroPagos||0;
 return '<article class="card presupuesto-resultado total-destacado '+tono+'" aria-label="Resultado estimado del mes"><h3>Resultado</h3>'+filaResumen(r.cerrado?'Al cierre':'Estimado al cierre',resultado,true)+filaResumen('Previsto inicial',importeResumen(r.ingresosPresupuesto??r.ingresosPrevistos)-importeResumen(r.gastosPrevistos))+(otrasSalidas?filaResumen(otrasSalidas===ahorro?'Ahorro aportado':'Otras salidas',-otrasSalidas):'')+'</article>';
}
export function vistaPresupuesto(r,filtro,edicion=null,cuentas=[],ultimoReal=null,ordenEdicion=null,busqueda='',categoria='todos',selectorMes='',subgrupo='todos',cerradas=new Set()){
 const totales=totalesCuadroMando(r);
 const filtros=[['todo','Todas'],['pendientes','Pendientes'],['rapido','Registro rápido']];
 const tabs='<div class="subtabs">'+filtros.map(([id,n])=>'<button class="'+(filtro===id?'active':'')+'" data-action="filtro-presupuesto" data-value="'+id+'">'+n+'</button>').join('')+'</div>';
 const gruposBase=['Ingresos','Deuda','Gastos fijos','Disfrute','Gastos extraordinarios','Ahorro del mes'];
 const gruposExtra=[...new Set(r.partidas.map(grupoVisual))].filter(g=>g&&!gruposBase.includes(g));
 const categorias=[['todos','Todos los grupos'],['gastos','Todos los gastos'],...gruposBase.concat(gruposExtra).map(g=>[g,etiquetaGrupoVisual(g,r.partidas)])];
 const subgrupos=opcionesSubgrupos(r,categoria);
 const buscar='<div class="presupuesto-busqueda"><input type="search" id="buscar-partida" aria-label="Buscar partida" placeholder="Buscar partida…" value="'+esc(busqueda)+'"><select id="categoria-partida" aria-label="Filtrar por grupo">'+categorias.map(([v,n])=>'<option value="'+esc(v)+'" '+(categoria===v?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select><select id="subgrupo-partida-filtro" aria-label="Filtrar por subgrupo">'+subgrupos.map(([v,n])=>'<option value="'+esc(v)+'" '+(subgrupo===v?'selected':'')+'>'+esc(n)+'</option>').join('')+'</select></div>';
 return '<div class="presupuesto-pantalla"><section class="presupuesto-cabecera" aria-label="Cuadro de mando del mes">'+selectorMes+'<div class="grid presupuesto-resumen-grid">'+tarjetaResumen('Ingresos',totales.ingresos,r.ingresosPresupuesto??r.ingresosPrevistos,r.entradasRegistradas??r.ingresosReales,r.ingresosPendientes)+tarjetaResumen('Gastos',totales.gastos,r.gastosPrevistos,r.gastosReales,r.gastosPendientes,true)+tarjetaResultado(r,totales)+'</div></section><h2 class="section presupuesto-titulo">Presupuesto del mes</h2>'+tabs+buscar+'<div class="budget-legend"><span>'+icon('coins')+' Registrar pago o cobro</span><span>'+icon('pencil')+' Editar partida</span><button type="button" class="text carpeta-alternar" data-action="alternar-carpetas-presupuesto">Plegar todo</button></div><div id="partidas-presupuesto">'+vistaPartidasPresupuesto(r,filtro,edicion,cuentas,ultimoReal,ordenEdicion,busqueda,categoria,subgrupo,cerradas)+'</div><button class="secondary wide" data-action="config" data-section="mensual">Configurar presupuesto</button><button class="secondary wide" data-action="'+(r.cerrado?'reabrir':'cerrar')+'">'+(r.cerrado?'Reabrir mes':'Revisar y cerrar mes')+'</button></div>';
}
export function vistaPartidasPresupuesto(r,filtro,edicion=null,cuentas=[],ultimoReal=null,ordenEdicion=null,busqueda='',categoria='todos',subgrupo='todos',cerradas=new Set()){
 const filas=filasPresupuesto(r,filtro,busqueda,categoria,subgrupo);
 const traspaso=mostrarTraspaso(filtro,busqueda,categoria,r,subgrupo),ahorro=mostrarAhorro(r,filtro,busqueda,categoria,subgrupo);
 const orden=filtro==='rapido'||filtro==='disfrute'?ordenGrupoRapido:ordenGrupo;
 const grupos=[...new Set([...filas.map(grupoVisual),...(traspaso?['Ingresos']:[])])].sort((a,b)=>orden(a)-orden(b));
 return (grupos.length?grupos.map(g=>{
 const grupo=filas.filter(p=>grupoVisual(p)===g);
 const ordenandoGrupo=Boolean(ordenEdicion&&ordenEdicion.grupo===g);
 const guardando=Boolean(ordenEdicion?.guardando);
 const renderSeccion=(miembros,subgrupo)=>{
 const ordenando=ordenandoGrupo&&ordenEdicion.modo!=='carpetas'&&(ordenEdicion.subgrupo??'sin-subgrupo')===subgrupo;
 const visibles=ordenando?ordenEdicion.ids.map(id=>miembros.find(p=>p.id_partida===id)).filter(Boolean):miembros;
 const controles=ordenando?'<div class="orden-controles"><button class="text" data-action="cancelar-orden" '+(guardando?'disabled':'')+'>Cancelar</button><button class="secondary" data-action="guardar-orden" '+(guardando?'disabled':'')+'>'+(guardando?'Guardando…':'Guardar')+'</button></div>':miembros.length>1&&!ordenEdicion?'<div class="carpeta-orden"><button class="text ordenar-grupo" data-action="ordenar-grupo" data-grupo="'+esc(g)+'" data-subgrupo="'+esc(subgrupo)+'">Ordenar partidas</button></div>':'';
 const renderFila=(p,i)=>{
 const realBloqueado=r.cerrado||r.mes>monthOf(today())?'disabled':'';
 const activo=Boolean(edicion&&edicion.idPartida===p.id_partida);
 const estado=p.cantidad?(p.es_recibo_fijo||p.restante===0?(p.tipo==='ingreso'?'Cobrado':'Pagado'):'Parcial'):null;
 const accionesNormales='<button class="budget-icon coin-btn" data-action="real-partida" data-modo="monedas" data-id="'+esc(p.id_partida)+'" '+realBloqueado+' aria-expanded="'+(activo&&edicion.modo==='monedas')+'" aria-label="Registrar '+(p.tipo==='ingreso'?'cobro':'pago')+' de '+esc(p.partida)+'">'+icon('coins')+'</button><button class="budget-icon pencil-btn" data-action="real-partida" data-modo="lapiz" data-id="'+esc(p.id_partida)+'" '+(r.cerrado?'disabled':'')+' aria-expanded="'+(activo&&edicion.modo==='lapiz')+'" aria-label="Editar partida '+esc(p.partida)+'">'+icon('pencil')+'</button>';
 const acciones=ordenando?[-1,1].map(d=>'<button class="budget-icon orden-flecha" data-action="mover-partida" data-direccion="'+d+'" data-id="'+esc(p.id_partida)+'" '+(guardando||(d===-1?i===0:i===visibles.length-1)?'disabled':'')+' aria-label="'+(d===-1?'Subir ':'Bajar ')+esc(p.partida)+'">'+(d===-1?'↑':'↓')+'</button>').join(''):accionesNormales;
 const editor=activo&&!ordenando?(edicion.modo==='lapiz'?editorLapiz(r,p,cuentas,edicion.idMovimiento):editorReal(r,p,cuentas,edicion.idMovimiento,edicion.modo)):'';
 return '<div class="budget-row"><div class="budget-head"><span class="budget-name-extra">'+esc(p.partida)+(p.origen==='manual'?'<span class="chip">Ajustado</span>':'')+(estado?'<span class="chip">'+estado+'</span>':'')+(p.id_partida===ultimoReal?'<span class="chip">Real guardado</span>':'')+'</span><div class="budget-actions">'+acciones+'</div></div><div class="budget-numbers"><div><small>Previsto</small><b>'+euro(p.previsto)+'</b></div><div><small>Real</small><b>'+(p.cantidad?euro(p.real):'—')+'</b></div><div><small>Desv.</small><b class="'+(p.cantidad||r.cerrado?p.desviacionCent<0?'negative':p.desviacionCent>0?'positive':'':'')+'">'+(p.cantidad||r.cerrado?signed(p.desviacionCent):'—')+'</b></div><div><small>Pendiente</small><b>'+euro(p.restante)+'</b></div></div>'+editor+'</div>';
  };
 return controles+(ordenando?'<div class="muted small orden-ayuda">Sube o baja las partidas dentro de esta carpeta y guarda el orden.</div>':'')+visibles.map(renderFila).join('');
 };
 const entrada=traspaso&&g==='Ingresos';
 const valor=totalCarpeta(grupo,filtro)+(entrada?(filtro==='pendientes'?r.traspasoEntradaPendiente||0:r.traspasoEntradaPrevisto||0):0);
 const contenido=contenidoSubgrupos(g,grupo,filtro,renderSeccion,cerradas,edicion?.idPartida,ordenandoGrupo?ordenEdicion:null,!ordenEdicion)+(entrada?filaTraspasos(r,'entrada',Boolean(ordenEdicion),edicion):'');
 return carpetaPresupuesto({grupo:g,titulo:etiquetaGrupoVisual(g,r.partidas),valor,filtro,contenido,cerradas,forzarAbierta:ordenandoGrupo||Boolean(edicion?.idPartida&&grupo.some(p=>edicion.idPartida===p.id_partida))||(entrada&&edicion?.direccionTraspaso==='entrada')});
 }).join(''):'')
 +(ahorro?carpetaPresupuesto({grupo:'Ahorro del mes',titulo:'Ahorro del mes',valor:filtro==='pendientes'?Math.max(0,(r.objetivoAhorroMes??r.objetivo??0)-(r.aportado||0)):(r.objetivoAhorroMes??r.objetivo??0),filtro,contenido:filaTraspasos(r,'ahorro',Boolean(ordenEdicion),edicion),cerradas,forzarAbierta:edicion?.direccionTraspaso==='ahorro'}):'')+(!grupos.length&&!ahorro?'<article class="card"><div class="empty">No hay partidas en este filtro.</div></article>':'');
}
