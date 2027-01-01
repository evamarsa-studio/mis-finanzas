import {chart} from '../../componentes/grafica.js';
import {shortMonth} from '../../utilidades/formato.js';
import {comparar,seleccionarPeriodo} from './calculos.js';
import {metrica,dinero,diferencia,tono,tablaComparacion,notaDesviacion,pestanas,colores} from './componentes.js';

export function vistaComparativa(meses,periodo,mes,tipo='gasto'){
 const gastos=tipo!=='ingreso',t=comparar(seleccionarPeriodo(meses,periodo,mes),gastos?'gasto':'ingreso'),anual=comparar(meses,gastos?'gasto':'ingreso');
 return pestanas([['gasto','Gastos'],['ingreso','Ingresos']],gastos?'gasto':'ingreso','analitica-tipo','analitica-tipos')
 +'<article class="card analitica-card"><div class="analitica-cifras tres">'+metrica('Previsto',dinero(t.previsto),'objetivo')+metrica(gastos?'Pagado':'Cobrado',dinero(t.real),'')+metrica('Desviación',diferencia(t.desviacion),tono(t.desviacion))+'</div>'
 +'<div class="analitica-estimacion"><span>Estimado al cierre</span><strong>'+dinero(t.estimado)+'</strong><small>Desviación estimada: <b class="'+tono(t.desviacionEstimada)+'">'+diferencia(t.desviacionEstimada)+'</b></small></div>'+notaDesviacion(t.provisional,t.observados,periodo==='anio',t.comparable)+'</article>'
 +'<h2 class="section">Evolución mensual de '+(gastos?'gastos':'ingresos')+'</h2><article class="card analitica-card">'+chart([{name:'Previsto',color:colores.previsto,values:anual.filas.map(f=>f.previsto),dash:true},{name:'Real',color:colores.real,values:anual.filas.map(f=>f.real)},{name:'Desviación',color:colores.desviacion,values:anual.filas.map(f=>f.desviacion)}],anual.filas.map(f=>shortMonth(f.mes)))+tablaComparacion(periodo==='mes'?t.filas:anual.filas)+'</article>'
 +'<p class="footer-note">Estimado al cierre = real + pendiente del presupuesto, y previsión de los meses futuros. '+(gastos?'Una desviación negativa indica exceso de gasto.':'Una desviación negativa indica ingresos inferiores a lo previsto.')+' No incluye traspasos entre cuentas.</p>';
}
