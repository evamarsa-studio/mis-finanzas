import {euro,esc} from '../utilidades/formato.js';
export function chart(series,labels){
 const W=340,H=154,L=45,R=10,T=10,B=25;
 let nums=series.flatMap(s=>s.values.filter(x=>x!==null&&Number.isFinite(x)));
 if(!nums.length)nums=[0];const lo=Math.min(0,...nums),hi=Math.max(100,...nums);const spread=hi-lo||100;
 const x=i=>L+(W-L-R)*(i/(Math.max(1,labels.length-1)));
 const y=v=>T+(H-T-B)*(hi-v)/spread;
 let grid='';for(let i=0;i<4;i++){const value=lo+(hi-lo)*i/3,yy=y(value),label=Math.round(value/100).toLocaleString('es-ES');grid+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+yy+'" y2="'+yy+'" stroke="#e4ebe6"/><text x="'+(L-5)+'" y="'+(yy+3)+'" text-anchor="end">'+label+'</text>';}
 let lines='';for(const s of series){let segment=[];const flush=()=>{if(segment.length>1)lines+='<polyline fill="none" stroke="'+s.color+'" stroke-width="2.1" '+(s.dash?'stroke-dasharray="4 4"':'')+' points="'+segment.map(p=>p.join(',')).join(' ')+'"/>';segment=[];};s.values.forEach((v,i)=>{if(v===null||!Number.isFinite(v)){flush();return;}const p=[x(i),y(v)];segment.push(p);lines+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="2.7" fill="'+s.color+'"><title>'+esc(labels[i]+': '+euro(v))+'</title></circle>';});flush();}
 const names=labels.map((v,i)=>'<text x="'+x(i)+'" y="'+(H-5)+'" text-anchor="middle">'+esc(v)+'</text>').join('');
 return '<div class="legend">'+series.map(s=>'<span><i style="background:'+s.color+'"></i>'+esc(s.name)+'</span>').join('')+'</div><svg class="chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Gráfico de evolución mensual">'+grid+lines+names+'</svg>';
}
