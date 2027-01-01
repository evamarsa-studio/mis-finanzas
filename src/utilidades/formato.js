export const cent=v=>Math.round(Number(v||0)*100);
export const euro=c=>new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format(c/100);
export const num=c=>new Intl.NumberFormat('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2}).format(c/100);
export const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
export const monthOf=d=>d.slice(0,7)+'-01';
export function shiftMonth(month,step){const [y,m]=month.split('-').map(Number);const d=new Date(y,m-1+step,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-01';}
export const monthName=m=>{const nombre=new Intl.DateTimeFormat('es-ES',{month:'long'}).format(new Date(m+'T12:00:00'));return nombre.charAt(0).toUpperCase()+nombre.slice(1)+' '+m.slice(0,4);};
export const shortMonth=m=>new Intl.DateTimeFormat('es-ES',{month:'short'}).format(new Date(m+'T12:00:00')).replace('.','');
export const dateLabel=d=>new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'short'}).format(new Date(d+'T12:00:00'));
export const esc=x=>String(x??'').replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[v]));
export const signed=c=>c>0?'+'+euro(c):euro(c);
