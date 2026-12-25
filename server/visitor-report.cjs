'use strict';

module.exports = async function visitorReport({visitors,totals}) {
  const PDFDocument = require('pdfkit');
  const doc = new PDFDocument({size:'A4',layout:'landscape',margin:0,autoFirstPage:false,
    info:{Title:'Mayfair visitor report'}});
  doc.registerFont('Devanagari',require.resolve('@fontsource/noto-sans-devanagari/files/noto-sans-devanagari-devanagari-400-normal.woff'));
  const chunks=[];
  const complete=new Promise((resolve,reject)=>{
    doc.on('data',chunk=>chunks.push(chunk));
    doc.on('end',()=>resolve(Buffer.concat(chunks)));
    doc.on('error',reject);
  });
  const elapsed=s=>Math.floor(s/60)+'m '+s%60+'s';
  const generated=new Date().toISOString().slice(0,16).replace('T',' ');
  const headers=['Visitor / Mobile','Favourites','Floors','Clicks','Active','Browser / Device','Location','Last seen (UTC)'];
  const widths=[136,96,92,44,65,102,106,101];
  let page=0,y=0;
  function nextPage(){
    doc.addPage();
    doc.rect(0,0,842,82).fill('#102d34');
    doc.fillColor('#a2ebd0').font('Helvetica-Bold').fontSize(9).text('METROPOLITAN MAYFAIR',30,17);
    doc.fillColor('white').fontSize(22).text('Visitor report',30,38);
    doc.font('Helvetica').fontSize(10).text(generated+' UTC     /     Page '+(++page),590,22,{width:218,align:'right'});
    doc.text([totals.visitors+' visitors',totals.favourites+' favourites',totals.clicks+' clicks',elapsed(totals.seconds)+' active'].join('     |     '),287,49,{width:521,align:'right'});
    let x=30;
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#21695e');
    headers.forEach((label,i)=>{doc.text(label,x+5,99);x+=widths[i];});
    y=119;
  }
  nextPage();
  if(!visitors.length)doc.font('Helvetica').text('No matching visitors',35,y+12);
  visitors.forEach((v,index)=>{
    const cells=[v.name+'\n'+v.phone,v.favourites.join(', ')||'—',v.floors.join(', ')||'—',
      String(v.total_clicks),elapsed(v.total_active_seconds),v.browser+'\n'+v.device,
      [v.city,v.country].filter(Boolean).join(', ')||'—',v.last_seen.slice(0,16).replace('T','\n')];
    const lines=cells.map((cell,i)=>cell.split('\n').map(text=>({
      text,font:/[\u0900-\u097f]/.test(text)?'Devanagari':'Helvetica',width:widths[i]-10
    })));
    const height=16+Math.max(...lines.map(column=>column.reduce((h,line)=>
      h+doc.font(line.font).fontSize(9).heightOfString(line.text,{width:line.width,lineGap:2}),0)));
    if(y+height>568)nextPage();
    if(index%2===0)doc.rect(30,y,782,height).fill('#edf5f3');
    let x=30;
    lines.forEach((column,i)=>{
      let top=y+8;
      for(const {font,text,width} of column){
        doc.font(font).fontSize(9).fillColor('#143039').text(text,x+5,top,{width,lineGap:2});
        top=doc.y;
      }
      x+=widths[i];
    });
    y+=height;
  });
  doc.end();
  return complete;
};
