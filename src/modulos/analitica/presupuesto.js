import {chart} from '../../componentes/grafica.js';
import {shortMonth,monthName,esc} from '../../utilidades/formato.js';
import {comparar,seleccionarPeriodo} from './calculos.js';
import {metrica,dinero,diferencia,tono,tablaComparacion,pestanas,colores} from './componentes.js';

export function vistaComparativa(meses,periodo,mes,tipo='gasto'){
 const gastos=tipo!=='ingreso',seleccion=seleccionarPeriodo(meses,periodo,mes),t=comparar(seleccion,gastos?'gasto':'ingreso'),anual=comparar(meses,gastos?'gasto':'ingreso');
 const etiquetaPeriodo=periodo==='anio'?'Año '+(meses[0]?.mes.slice(0,4)||''):seleccion[0]?monthName(seleccion[0].mes):'Mes seleccionado';
 const textoCerrados=t.cerrados===0?'Sin meses cerrados':t.cerrados===1?'1 mes cerrado':t.cerrados+' meses cerrados';
 return pestanas([['gasto','Gastos'],['ingreso','Ingresos']],gastos?'gasto':'ingreso','analitica-tipo','analitica-tipos')
 +'<article class="card analitica-card"><h3 class="analitica-periodo-titulo">'+esc(etiquetaPeriodo)+'</h3><div class="analitica-cifras tres">'+metrica('Previsto '+(periodo==='anio'?'anual':'del mes'),dinero(t.previsto),'objetivo')+metrica((gastos?'Pagado':'Cobrado')+(periodo==='anio'?' hasta hoy':''),dinero(t.real),'')+metrica('Desviación al cierre',diferencia(t.desviacion),tono(t.desviacion),textoCerrados)+'</div>'
 +'<p class="muted small analitica-nota">'+(t.cerrados?'La desviación solo compara los importes de los meses cerrados.':'La desviación aparecerá al cerrar el mes, cuando sepamos lo que realmente se ha '+(gastos?'gastado':'cobrado')+'.')+'</p>'
 +'<details class="analitica-estimacion-detalle"><summary>Ver estimación '+(periodo==='anio'?'a fin de año':'a fin de mes')+'</summary><div class="analitica-estimacion"><span>Estimado al cierre</span><strong>'+dinero(t.estimado)+'</strong><small>Desviación estimada: <b class="'+tono(t.desviacionEstimada)+'">'+diferencia(t.desviacionEstimada)+'</b></small></div><p class="muted small">Real registrado más lo pendiente de cobrar o pagar y el presupuesto de los meses futuros.</p></details></article>'
 +'<h2 class="section">Evolución mensual de '+(gastos?'gastos':'ingresos')+'</h2><article class="card analitica-card">'+chart([{name:'Previsto',color:colores.previsto,values:anual.filas.map(f=>f.previsto),dash:true},{name:'Real',color:colores.real,values:anual.filas.map(f=>f.real)},{name:'Desviación al cierre',color:colores.desviacion,values:anual.filas.map(f=>f.desviacion)}],anual.filas.map(f=>shortMonth(f.mes)))+tablaComparacion(periodo==='mes'?t.filas:anual.filas)+(t.provisional?'<p class="muted small analitica-nota">* Mes abierto: real registrado hasta hoy, aún sin desviación definitiva.</p>':'')+'</article>'
 +'<p class="footer-note">'+(gastos?'Desviación positiva: has gastado menos de lo presupuestado.':'Desviación positiva: has cobrado más de lo presupuestado.')+' No incluye traspasos entre cuentas.</p>';
}
