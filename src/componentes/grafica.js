import {euro,esc} from '../utilidades/formato.js';
export function chart(series,labels,{zeroBaseline=true,ariaLabel='Gráfico de evolución mensual',etiquetasReducidas=false}={}){
 const W=340,H=166,L=51,R=12,T=13,B=27;
 let nums=series.flatMap(s=>s.values.filter(x=>x!==null&&Number.isFinite(x)));
 if(!nums.length)nums=[0];
 const min=Math.min(...nums),max=Math.max(...nums);
 let lo=zeroBaseline?Math.min(0,min):min,hi=zeroBaseline?Math.max(100,max):max;
 if(!zeroBaseline){const delta=Math.max((hi-lo)*.12,10000);lo-=delta;hi+=delta;}
 const spread=hi-lo||100;
 const x=i=>L+(W-L-R)*(i/(Math.max(1,labels.length-1)));
 const y=v=>T+(H-T-B)*(hi-v)/spread;
 let grid='';
 for(let i=0;i<4;i++){const value=lo+(hi-lo)*i/3,yy=y(value),label=Math.round(value/100).toLocaleString('es-ES');grid+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+yy+'" y2="'+yy+'" stroke="#e4ebe6"/><text x="'+(L-5)+'" y="'+(yy+3)+'" text-anchor="end">'+label+'</text>';}
 if(lo<0&&hi>0)grid+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y(0)+'" y2="'+y(0)+'" stroke="#b6c8c0" stroke-width="1"/>';
 let lines='';
 for(const s of series){
  let segment=[];
  const flush=()=>{if(segment.length>1)lines+='<polyline fill="none" stroke="'+s.color+'" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" '+(s.dash?'stroke-dasharray="5 4"':'')+' points="'+segment.map(p=>p.join(',')).join(' ')+'"/>';segment=[];};
  s.values.forEach((v,i)=>{if(v===null||!Number.isFinite(v)){flush();return;}const p=[x(i),y(v)];segment.push(p);lines+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+(s.dash?'2.2':'3')+'" fill="'+(s.dash?'white':s.color)+'" stroke="'+s.color+'" stroke-width="1.3"><title>'+esc(s.name+' · '+labels[i]+': '+euro(v))+'</title></circle>';});flush();
 }
 // Etiquetas alternas en la trayectoria de ahorro; conserva inicio, hoy y último mes.
 const visibles=labels.map((v,i)=>!etiquetasReducidas||i===0||i===labels.length-1||v==='Hoy'||i%2===0&&labels[i-1]!=='Hoy'&&labels[i+1]!=='Hoy'&&i<labels.length-1);
 const names=labels.map((v,i)=>visibles[i]?'<text x="'+x(i)+'" y="'+(H-7)+'" text-anchor="middle" '+(v==='Hoy'?'font-weight="700"':'')+'>'+esc(v==='Inicio'&&labels.length>12?'Ini.':v)+'</text>':'').join('');
 return '<div class="legend">'+series.map(s=>'<span><i class="legend-line '+(s.dash?'legend-dash':'')+'" style="border-color:'+s.color+'"></i>'+esc(s.name)+'</span>').join('')+'</div><svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(ariaLabel)+'">'+grid+lines+names+'</svg>';
}
