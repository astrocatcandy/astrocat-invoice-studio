'use strict'
const eur=n=>(n/100).toFixed(2).replace('.',',')+' €'
const date=s=>s.split('-').reverse().join('.')
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Berlin'})
const tier=n=>n>=100?45:n>=50?35:n>=25?25:0
function totals(o){
 const qty=o.lines.reduce((a,l)=>a+l.qty,0)
 const sub=o.lines.reduce((a,l)=>a+l.qty*l.price,0)
 return {qty,sub,expected:tier(qty),total:sub-o.discount+o.shipping}
}
function validate(o,p){
 const {qty,total,sub,expected}=totals(o)
 if(![p.name,p.street,p.city,p.tax,p.email,o.billing,o.delivery,o.shipped,o.number,o.issued].every(v=>v?.trim()))throw Error('Bitte Firmenprofil, Anschriften, Versanddatum und Nummer vervollständigen.')
 if(!/^[A-Za-z0-9_-]{1,32}$/.test(o.number))throw Error('Nummer prüfen. Erlaubt sind Buchstaben, Ziffern, - und _.')
 if(o.issue)throw Error(o.issue)
 if(!o.lines.length||o.lines.some(l=>!l.name||l.qty<=0||l.price<0)||![qty,sub,total,o.discount,o.shipping].every(Number.isSafeInteger)||o.shipping<0||o.discount<0||o.discount>sub||total<=0||total!==o.total)throw Error('Beträge stimmen nicht mit der Bestellung überein.')
 if(!o.paid&&(!o.due||o.due<o.issued||!p.iban))throw Error('IBAN und vereinbarte Fälligkeit prüfen.')
 if(!o.review&&(o.code!==(expected?'B2B'+expected:'')||Math.abs(Math.round(sub*expected/100)-o.discount)>1))throw Error('Rabatt weicht von der Staffel ab. Bitte prüfen und bestätigen.')
 if(o.shipped>today()||o.issued>today())throw Error('Datum liegt in der Zukunft.')
 if([o.billing,o.delivery].some(a=>a.split('\n').length>6))throw Error('Maximal sechs Zeilen je Anschrift.')
}
function layout(o,p,draft){
 const {sub,qty}=totals(o),pages=[]
 for(let offset=0;offset<o.lines.length;offset+=12){
  const a=[],t=(s,x,y,size=10,b=false,r=false,w=155)=>a.push([String(s),x,y,size,b,r,w])
  const line=(y,width=.45,x=40)=>a.push(['line',x,y,555,width])
  t('ASTROCAT CANDY',40,52,12,true);t('Rechnung',40,88,30,true,false,175)
  if(draft)t('ENTWURF',225,87,10,true)
  a.push(['logo',473,26]);line(119,1.3)
  ;['Rechnungsnummer','Bestellnummer','Rechnungsdatum','Versanddatum'].forEach((s,i)=>{
   const x=[40,183,310,447][i]
   t(s,x,136,9);t([o.number,o.name,date(o.issued),date(o.shipped)][i],x,152,11,true,false,i===0?138:112)
  })
  line(164)
  ;['RECHNUNGSADRESSE','LIEFERADRESSE','LIEFERANT'].forEach((s,i)=>{
   const x=[40,217,395][i]
   t(s,x,187,9,true)
   ;[o.billing,o.delivery,['Astrocat Candy',p.name,p.street,p.city,'Deutschland',p.email].join('\n')][i].split('\n').forEach((v,j)=>t(v,x,206+j*13,10,!j))
  })
  line(293,1.2)
  ;['Pos.','Artikel','Menge','Einzelpreis','Gesamt'].forEach((v,i)=>t(v,[40,75,398,474,555][i],309,9.5,true,i>1))
  line(317,.8)
  const rows=o.lines.slice(offset,offset+12)
  rows.forEach((l,i)=>{
   const y=332+21*i
   t(offset+i+1,40,y);t(l.name,75,y,10,false,false,272)
   t(l.qty,398,y,10,false,true,43);t(eur(l.price),474,y,10,false,true,70);t(eur(l.qty*l.price),555,y,10,false,true,76)
   line(y+6,i===rows.length-1?1:.23)
  })
  if(offset+12>=o.lines.length){
   const y=592-(12-rows.length)*15
   const paid=o.paid?o.total:0
   ;['Zwischensumme ('+qty+' Tüten)','Rabatt '+o.code,'Versand','Gesamtsumme','Bereits bezahlt','Offener Betrag'].forEach((s,i)=>{
    const b=i===3||i===5,h=y+[0,18,36,62,83,106][i]
    t(s,315,h,b?12:10,b);t(eur([sub,-o.discount,o.shipping,o.total,paid,o.total-paid][i]),555,h,b?12:10,b,true,92)
   })
   line(y+46,.7,315);line(y+92,.4,315)
   t(o.paid?'Vollständig bezahlt':'Zahlung auf Rechnung',40,y+3,14,true,false,260)
   const notes=o.paid?['Vielen Dank für Ihre Bestellung.','Es ist keine weitere Zahlung erforderlich.']:['Zahlbar bis '+date(o.due),p.name,'IBAN '+p.iban,'Verwendungszweck '+o.number]
   notes.forEach((s,i)=>t(s,40,y+26+i*16,10,false,false,258))
  }
  line(730,1);t('Für diesen Umsatz gilt die Steuerbefreiung für Kleinunternehmer gemäß § 19 Abs. 1 UStG.',40,750,10,false,false,515)
  t('Astrocat Candy · '+p.name+' · '+p.street+' · '+p.city,40,781,9,true,false,445)
  t('Steuernummer: '+p.tax+' · '+p.email,40,797,9,false,false,430)
  t('Seite '+(pages.length+1)+' von '+Math.ceil(o.lines.length/12),555,797,9,false,true)
  pages.push(a)
 }
 return pages
}
const query=`query Orders($cursor:String){
 orders(first:5,after:$cursor,sortKey:CREATED_AT,reverse:true){
 pageInfo{hasNextPage endCursor}
 nodes{id name tags sourceName discountCodes email cancelledAt displayFinancialStatus displayFulfillmentStatus
 billingAddress{company name address1 address2 zip city countryCodeV2}
 shippingAddress{company name address1 address2 zip city countryCodeV2}
 totalPriceSet{shopMoney{amount currencyCode}}
 totalShippingPriceSet{shopMoney{amount}}
 totalDiscountsSet{shopMoney{amount}}
 totalTaxSet{shopMoney{amount}}
 totalRefundedSet{shopMoney{amount}}
 lineItems(first:100){pageInfo{hasNextPage} nodes{name quantity originalUnitPriceSet{shopMoney{amount}}}}
 }}}`
function cents(set){
 const n=Number(set?.shopMoney?.amount)
 if(!Number.isFinite(n))throw Error('Fehlender Betrag im Import.')
 return Math.round(n*100)
}
function address(a){
 return a?[a.company,a.name,a.address1,a.address2,[a.zip,a.city].filter(Boolean).join(' '),a.countryCodeV2==='DE'?'Deutschland':a.countryCodeV2].filter(Boolean).join('\n'):''
}
function convert(s){
 const code=s.discountCodes.find(c=>/^B2B(25|35|45)$/i.test(c))?.toUpperCase()||''
 const b2b=!!code||s.tags.some(t=>t.toLowerCase()==='b2b-bestellung')
 const billing=address(s.billingAddress),delivery=address(s.shippingAddress)
 let issue=''
 if(s.cancelledAt||cents(s.totalRefundedSet)||!['PAID','PENDING','AUTHORIZED'].includes(s.displayFinancialStatus))issue='Storno, Erstattung oder Zahlungsstatus separat prüfen.'
 else if(s.lineItems.pageInfo.hasNextPage)issue='Über 100 Positionen. Import unvollständig.'
 else if(s.totalPriceSet.shopMoney.currencyCode!=='EUR'||cents(s.totalTaxSet)||[s.billingAddress,s.shippingAddress].some(a=>a&&a.countryCodeV2!=='DE'))issue='Nur Inlandsbestellungen in Euro ohne Umsatzsteuer unterstützt.'
 return {id:s.id,name:s.name,billing,delivery,email:s.email||'',code,paid:s.displayFinancialStatus==='PAID',issue,
 source:b2b?'B2B':s.sourceName==='shopify_draft_order'?'Bestellentwurf':'Weitere',
 fulfillment:s.displayFulfillmentStatus,discount:cents(s.totalDiscountsSet),shipping:cents(s.totalShippingPriceSet),total:cents(s.totalPriceSet),
 lines:s.lineItems.nodes.map(l=>({name:l.name,qty:l.quantity,price:cents(l.originalUnitPriceSet)}))}
}
const sample={id:'demo',name:'AC-DEMO',source:'B2B',email:'demo@example.org',billing:'Kiosk am Park\nMusterweg 1\n10115 Berlin\nDeutschland',delivery:'Kiosk am Park\nMusterweg 1\n10115 Berlin\nDeutschland',paid:true,code:'B2B45',shipping:499,discount:21546,total:26833,shipped:today(),issued:today(),number:'DEMO-01',lines:['Blaubeerringe','Cherry Cola Pops','Colaringe','Crunchies Sour Blue','Erdbeerringe','Fruchtringe','Kirschen','Krachmacher Blue','Passionsfruchtringe','Pfirsichringe','Rainbow Bites','Schoko Crunchies'].map(name=>({name:'Gefriergetrocknete '+name,qty:10,price:399}))}
const demoProfile={name:'Alex Beispiel',street:'Musterweg 2',city:'10115 Berlin',email:'studio@example.org',tax:'MUSTER'}
if(typeof module!=='undefined')module.exports={sample,demoProfile,tier,layout,validate,convert,totals}
