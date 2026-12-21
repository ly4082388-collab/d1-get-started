const prices={'Puri Thali':50,'Roti Thali':60};
const statuses=['Received','Confirmed','Preparing','Out for delivery','Delivered','Cancelled'];
const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const menus=[['Sabji','Dal','Rice','Salad','Saunf'],['Paneer Sabji','Dal Fry','Rice','Salad','Saunf'],['Soya Paneer Sabji','Dal Tadka','Rice','Salad','Saunf'],['Aloo Tamatar Sabji','Dal Makhani','Rice','Salad','Saunf'],['Seasonal Sabji','Simple Dal','Rice','Salad','Saunf'],['Sabji','Dal','Rice','Salad','Saunf'],['Sabji','Dal','Rice','Salad','Saunf']];
const json=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store'}});
const day=()=>new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Kolkata',weekday:'long'}).format(new Date());
function auth(r,e){if(!e.ADMIN_PASSWORD||e.ADMIN_PASSWORD.length<12)return false;return r.headers.get('Authorization')==='Basic '+btoa('admin:'+e.ADMIN_PASSWORD)}
export default {async fetch(r,e){try{let u=new URL(r.url),p=u.pathname;
if(p==='/admin'||p==='/admin.html'||p.startsWith('/api/admin/')){if(!auth(r,e))return new Response('Admin login required',{status:401,headers:{'WWW-Authenticate':'Basic realm="Run Food Admin"','Cache-Control':'no-store'}});if(p==='/admin'||p==='/admin.html')return e.ASSETS.fetch(new Request(new URL('/admin.html',r.url),r));}
if(p==='/api/orders'&&r.method==='POST'){
let b=await r.json(),name=String(b.name||'').trim(),phone=String(b.phone||''),address=String(b.address||'').trim(),note=String(b.note||'').trim();
if(!name||name.length>100||!/^\d{10}$/.test(phone)||!address||address.length>500||note.length>500||!['Cash on delivery','UPI (confirm with seller)'].includes(b.payment))return json({error:'Check delivery details'},400);
if(b.day!==day())return json({error:'Menu changed. Refresh page.'},409);
let items=[];for(let [n,price] of Object.entries(prices)){let q=b.qty?.[n]||0;if(!Number.isInteger(q)||q<0||q>99)return json({error:'Invalid quantity'},400);if(q)items.push({name:n,qty:q,price})}if(!items.length)return json({error:'Empty cart'},400);
let id='RF-'+crypto.randomUUID().slice(0,8).toUpperCase(),token=crypto.randomUUID(),created=new Date().toISOString(),data={name,phone,address,note,payment:b.payment,day:day(),items,menu:menus[days.indexOf(day())],total:items.reduce((s,i)=>s+i.qty*i.price,0)};
await e.DB.prepare('INSERT INTO orders (id,token,created,data,status) VALUES (?,?,?,?,?)').bind(id,token,created,JSON.stringify(data),'Received').run();return json({id,token,status:'Received',total:data.total},201)}
if(p==='/api/track'&&r.method==='POST'){let b=await r.json(),o=await e.DB.prepare('SELECT id,status,data FROM orders WHERE id=? AND token=?').bind(String(b.id||''),String(b.token||'')).first();return o?json({id:o.id,status:o.status,total:JSON.parse(o.data).total}):json({error:'Not found'},404)}
if(p==='/api/admin/orders'&&r.method==='GET'){let a=await e.DB.prepare('SELECT id,created,data,status FROM orders ORDER BY created DESC LIMIT 500').all();return json({orders:a.results.map(o=>({...JSON.parse(o.data),id:o.id,created:o.created,status:o.status})),statuses})}
if(p==='/api/admin/status'&&r.method==='POST'){let b=await r.json();if(!statuses.includes(b.status))return json({error:'Invalid status'},400);let a=await e.DB.prepare('UPDATE orders SET status=? WHERE id=?').bind(b.status,String(b.id||'')).run();return json({ok:a.meta.changes>0},a.meta.changes?200:404)}
if(p.startsWith('/api/'))return json({error:'Not found'},404);return e.ASSETS.fetch(r);
}catch(err){return json({error:'Request failed. Please try again.'},500)}}};
