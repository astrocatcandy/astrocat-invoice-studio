'use strict'
const $=s=>document.querySelector(s),modal=$('dialog')
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;')
const call=(cmd,args={})=>window.webkit.messageHandlers.studio.postMessage({cmd,...args})
let state,version,tab=0,search='',current,busy=false,timer,cursor='',session=''
const profile=()=>current.id==='demo'?demoProfile:state.profile
const button=(a,title,primary=false)=>'<button data-act="'+a+'" class="'+(primary?'primary':'')+'">'+title+'</button>'
function field(id,title,value='',type='text'){
 return '<label>'+title+'<input autocomplete="off" type="'+type+'" id="'+id+'" value="'+esc(value)+'"></label>'
}
const value=id=>$('#'+id).value.trim()
function notice(s){
 $('#msg').textContent=s;$('#msg').hidden=false
 clearTimeout(timer);timer=setTimeout(()=>$('#msg').hidden=true,5500)
}
function show(title,html){
 $('#body').innerHTML='<div class=row><h2>'+esc(title)+'</h2><button class=push data-act=close>Schließen</button></div>'+html
 $('#err').textContent=''
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function closeModal(){modal.close();$('#body').replaceChildren()}
async function save(next,args={}){
 await call('save',{data:JSON.stringify(next),version:String(version),...args})
 state=next;version++;draw()
}
function draw(){
 const all=state.orders,archive=all.filter(o=>o.final),drafts=all.filter(o=>!o.final&&o.source==='B2B')
 $('#caption').textContent=state.profile.shop||'Lokal auf deinem Mac · Noch kein Shop verbunden'
 $('#stats').innerHTML=['Zur Freigabe','Archiv · bezahlt','Archiv · offen bei Freigabe'].map((s,i)=>'<div><small>'+s+'</small><strong>'+(i?eur(archive.filter(o=>o.paid===(i===1)).reduce((n,o)=>n+o.total,0)):drafts.length)+'</strong></div>').join('')
 $('#tabs').innerHTML=['B2B','Bestellentwürfe','Alle Importe','Archiv'].map((s,i)=>'<button class="'+(tab===i?'active':'')+'" data-act="tab'+i+'">'+s+'</button>').join('')+'<input class=push type=search placeholder="Bestellung oder Kunde" value="'+esc(search)+'">'
 $('nav input').oninput=e=>{search=e.target.value;rows()}
 rows()
}
function rows(){
 const items=state.orders.map((o,i)=>[o,i]).filter(([o])=>(o.final?tab===3:tab===2||o.source===['B2B','Bestellentwurf'][tab])&&[o.name,o.billing,o.number].join(' ').toLowerCase().includes(search.toLowerCase()))
 $('#orders').innerHTML=items.length?'<table><tr><th>Bestellung</th><th>Kunde</th><th>Rabatt</th><th>Betrag</th><th>Zahlung</th><th>Rechnung</th></tr>'+items.map(([o,i])=>'<tr><td><b>'+esc(o.name)+'</b></td><td>'+esc(o.billing.split('\n')[0])+'</td><td>'+esc(o.code||'–')+'</td><td>'+eur(o.total)+'</td><td>'+(o.issue?'Prüfen':o.paid?'<em>Bezahlt</em>':'Offen')+'</td><td>'+button('open'+i,o.final?esc(o.number):'Prüfen →',true)+'</td></tr>').join('')+'</table>':'<div class=empty><h2>'+(state.orders.length?'Keine passenden Bestellungen':'Deine erste Rechnung')+'</h2><p>'+(state.orders.length?'Filter oder Suche ändern.':'Teste die PDF-Vorschau mit einer Musterbestellung oder verbinde deinen Shop.')+'</p>'+button('demo','Musterbestellung öffnen',true)+'</div>'
}
function settings(){
 const p=state.profile
 show('Firmenprofil','<div class=grid>'+Object.entries({name:'Vollständiger Name',tax:'Steuernummer',street:'Straße und Hausnummer',city:'PLZ und Ort',email:'Geschäftliche E-Mail',iban:'IBAN für Rechnungskauf',shop:'Shop · name.myshopify.com',client:'Shopify Client-ID (optional)'}).map(([k,v])=>field(k,v,p[k])).join('')+'</div><p>Diese Daten bleiben auf diesem Mac. Zugangstoken werden nicht gespeichert.</p><footer>'+button('profile','Profil speichern',true)+'</footer>')
}
function order(o){
 current={issued:today(),number:'AC-RE-'+today().slice(0,4)+'-'+String(state.seq).padStart(4,'0'),...o}
 const {qty,sub,expected}=totals(o)
 let details='<p>'+esc(o.name)+' · '+qty+' Tüten · '+esc(o.fulfillment||o.source)+'</p><table>'+o.lines.map(l=>'<tr><td>'+esc(l.name)+'</td><td>'+l.qty+' × '+eur(l.price)+'</td><td>'+eur(l.qty*l.price)+'</td></tr>').join('')+'</table><p>'+eur(sub)+' − '+eur(o.discount)+' Rabatt ('+esc(o.code||'ohne Code')+') + '+eur(o.shipping)+' Versand = <b>'+eur(o.total)+'</b> · '+(o.paid?'Bezahlt':'Offen')+'</p>'
 if(o.final)return show('Archiv · '+o.number,details+'<p>'+esc(o.billing).replaceAll('\n','<br>')+'</p><footer>'+button('preview','PDF ansehen')+button('export','PDF sichern')+button('mail','Gmail-Entwurf',true)+'</footer>')
 const addr=(k,title)=>'<label>'+title+'<textarea id="'+k+'">'+esc(o[k])+'</textarea></label>'
 show(o.id==='demo'?'Musterbestellung · keine Freigabe':'Gesamtrechnung prüfen',details+
 (o.issue?'<p class=warn>'+esc(o.issue)+'</p>':'')+
 '<div class=grid>'+addr('billing','Rechnungsanschrift')+addr('delivery','Lieferanschrift')+field('number','Rechnungsnummer',current.number)+field('issued','Rechnungsdatum',current.issued,'date')+field('shipped','Versanddatum',o.shipped,'date')+(o.paid?'':field('due','Vereinbarte Fälligkeit',o.due,'date'))+'</div>'+
 ((o.code!==(expected?'B2B'+expected:'')||Math.abs(Math.round(sub*expected/100)-o.discount)>1)?'<label class=warn><input type=checkbox id=review> Abweichung von '+expected+' % geprüft. Shopify-Rabatt übernehmen.</label>':'')+
 '<footer>'+button('preview','PDF-Vorschau',true)+(o.id==='demo'?'':button('confirm','Zur Freigabe →'))+'</footer>')
}
function collect(){
 if(current.final)return
 for(const k of ['billing','delivery','number','issued','shipped','due'])if($('#'+k))current[k]=value(k)
 current.review=$('#review')?.checked||false
 validate(current,profile())
}
async function sync(){
 const shop=state.profile.shop,client=state.profile.client,secret=value('secret')
 if(!shop||!secret)throw Error('Shop im Firmenprofil und Zugang hier eintragen.')
 if(session!==shop){cursor='';session=shop}
 $('#err').textContent='Bestellungen werden geladen …'
 const res=await call('shop',{shop,client,secret,query,cursor})
 if(res.errors?.length)throw Error(res.errors[0].message)
 const page=res.data.orders,orders=state.orders.slice()
 for(const s of page.nodes){
  const o=convert(s);o.id=shop+'/'+o.id
  const i=orders.findIndex(x=>x.id===o.id)
  if(i<0)orders.push(o)
  else if(!orders[i].final)orders[i]=o
 }
 tab=0;search=''
 await save({...state,orders})
 cursor=page.pageInfo.hasNextPage?page.pageInfo.endCursor:''
 $('#err').textContent=page.nodes.length+' Bestellungen geprüft. '+(cursor?'Weitere Seite verfügbar.':'Ende erreicht.')
 $('[data-act=sync]').textContent=cursor?'Nächste Seite':'Erneut abrufen'
}
async function act(a){
 if(a.startsWith('tab')){tab=Number(a.slice(3));draw();return}
 if(a.startsWith('open'))return order(state.orders[Number(a.slice(4))])
 switch(a){
 case 'close':return closeModal()
 case 'demo':return order(sample)
 case 'settings':return settings()
 case 'profile':{
  const p={}
  for(const k of ['name','tax','street','city','email','iban','shop','client'])p[k]=value(k)
  p.shop=p.shop.toLowerCase()
  if(p.shop&&!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(p.shop))throw Error('Bitte die myshopify.com-Domain eintragen.')
  await save({...state,profile:p});closeModal();return notice('Profil gespeichert.')
 }
 case 'connect':
  if(!state.profile.shop)return settings()
  cursor=''
  return show('Shopify · '+state.profile.shop,'<p>Jeweils fünf Bestellungen, neueste zuerst. Auch weitere Bestellungen werden lokal gespeichert. Nur Lesezugriff erforderlich.</p>'+field('secret',state.profile.client?'Client Secret':'Admin-API-Zugriffstoken','','password')+'<footer>'+button('sync','Abrufen',true)+'</footer>')
 case 'sync':return sync()
 case 'preview':
  collect()
  return call('preview',current.final?{id:current.id,number:current.number}:{pages:layout(current,profile(),true),number:current.number})
 case 'confirm':
  collect()
  return show('Gesamtrechnung freigeben?', '<p>'+esc(current.name)+' · '+esc(current.number)+' · '+eur(current.total)+'</p><p>'+esc(current.billing).replaceAll('\n','<br>')+'</p><p>Alle Lieferungen dieser Bestellung werden zusammen abgerechnet. Prüfe, dass noch keine Rechnung dafür existiert und alle Lieferungen und Zahlungen berücksichtigt sind.</p><p>Die PDF wird fest archiviert. Es wird keine E-Mail versendet.</p><footer>'+button('back','Zurück')+button('final','Verbindlich freigeben',true)+'</footer>')
 case 'back':return order(current)
 case 'final':{
  if(current.id==='demo'||current.final)throw Error('Freigabe nicht möglich.')
  validate(current,profile())
  const issued={...current,final:true}
  await save({...state,seq:state.seq+1,orders:state.orders.map(o=>o.id===issued.id?issued:o)},{id:issued.id,number:issued.number,pages:layout(issued,profile(),false)})
  tab=3;draw();return order(issued)
 }
 case 'backup':return call('backup')
 case 'export':return call('export',{id:current.id,number:current.number})
 case 'mail':return show('Gmail-Entwurf mit PDF',field('to','Empfänger',current.email)+field('token','Google OAuth-Zugriffstoken · gmail.compose','','password')+'<p>Erstellt einen Entwurf im verbundenen Gmail-Konto. Du versendest selbst in Gmail.</p><footer>'+button('draft','Entwurf erstellen',true)+'</footer>')
 case 'draft':
  await call('gmail',{id:current.id,number:current.number,token:value('token'),to:value('to')})
  closeModal();notice('Entwurf in Gmail gespeichert.');break
 }
}
modal.oncancel=e=>{if(busy)e.preventDefault()}
modal.onclose=()=>{$('#body').replaceChildren()}
document.addEventListener('click',async e=>{
 const a=e.target.closest('button')?.dataset.act
 if(!a||busy)return
 busy=true;$('#err').textContent=''
 try{await act(a)}catch(err){if(modal.open)$('#err').textContent=err.message;else notice(err.message)}finally{busy=false}
})
async function init(){
 const saved=JSON.parse(await call('load'))
 version=saved.version;state={profile:{},orders:[],seq:1,...saved.data}
 draw()
}
init().catch(e=>{$('#caption').textContent='Startfehler · '+e.message})
