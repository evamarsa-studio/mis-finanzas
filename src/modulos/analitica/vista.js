import {today,monthName} from '../../utilidades/formato.js';
import {resumenEjercicio,seleccionarPeriodo} from './calculos.js';
import {selector,pestanas} from './componentes.js';
import {vistaAhorroAnalitico} from './ahorro.js';
import {vistaComparativa} from './presupuesto.js';
import {vistaEstadisticas} from './gastos.js';

export function vistaAnalitica(datos,estado={}){
 const ejercicios=datos.ejercicios.slice().sort((a,b)=>a.anio-b.anio);
 const anio=ejercicios.some(e=>e.anio===Number(estado.anio))?Number(estado.anio):ejercicios.at(-1)?.anio;
 const mesPreferido=Number(estado.mes)||Number(today().slice(5,7)),periodo=estado.periodo==='mes'?'mes':'anio',seccion=estado.seccion||'ahorro';
 if(!anio)return '<p class="empty">Crea un ejercicio para consultar la analítica.</p>';
 const meses=resumenEjercicio(datos,anio),disponibles=meses.map(r=>Number(r.mes.slice(5,7))),mes=disponibles.includes(mesPreferido)?mesPreferido:disponibles[0]??1,seleccion=seleccionarPeriodo(meses,periodo,mes);
 const filtros='<section class="analitica-cabecera"><h1>Analítica</h1><div class="analitica-periodo">'+selector('analitica-anio','Ejercicio',ejercicios.map(e=>[e.anio,e.anio]),anio)+selector('analitica-periodo','Periodo',[['anio','Año completo'],['mes','Por mes']],periodo)+(periodo==='mes'?selector('analitica-mes','Mes',meses.map(r=>[Number(r.mes.slice(5,7)),monthName(r.mes).replace(/ \d{4}$/,'')]),mes):'')+'</div></section>';
 const tabs=pestanas([['ahorro','Ahorro'],['comparativa','Presupuesto'],['gastos','Gastos por categoría']],seccion,'analitica-seccion','analitica-tabs');
 const cuerpo=seccion==='comparativa'?vistaComparativa(meses,periodo,mes,estado.tipo):seccion==='gastos'?vistaEstadisticas(seleccion,estado,meses,periodo):vistaAhorroAnalitico(datos,anio,periodo,mes);
 return '<div class="analitica-pantalla">'+filtros+tabs+cuerpo+'</div>';
}
