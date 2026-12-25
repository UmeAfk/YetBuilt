'use strict';

window.MayfairDimensions = (() => {
  const mode = [1,2,3].includes(dimensionDisplayMode) ? dimensionDisplayMode : 1;
  const ns='http://www.w3.org/2000/svg';
  const node=(tag,attributes={})=>{const el=document.createElementNS(ns,tag);for(const [key,value]of Object.entries(attributes))el.setAttribute(key,value);return el;};
  const filename=source=>source.startsWith('assets/dimensions/') ? source.slice('assets/dimensions/'.length) : null;
  const metadata=source=>dimensionRoomData[filename(source)];
  function sourceFor(source){const data=metadata(source);return mode!==1&&data ? 'assets/top/'+data.top : source;}
  function annotation(room){
    const text=document.createElement('span');text.className='dimension-annotation';
    const label=document.createElement('span');label.className='dimension-room-name';label.textContent=room.label;
    const size=document.createElement('span');size.className='dimension-room-size';size.textContent=room.dimensions;
    text.append(label,size);return text;
  }
  class Board {
    constructor(container,image){
      this.container=container;this.image=image;this.layer=document.createElement('div');this.layer.className='dimension-layer';this.layer.hidden=true;container.append(this.layer);
      this.onLoad=()=>this.layout();image.addEventListener('load',this.onLoad);this.onError=()=>{this.layer.hidden=true;};image.addEventListener('error',this.onError);
      this.resize=new ResizeObserver(()=>this.layout());this.resize.observe(image);this.resize.observe(container);
      this.onResize=()=>this.layout();window.addEventListener('resize',this.onResize);
    }
    update(source){
      this.source=source;this.data=mode===1?null:metadata(source);this.pinned=null;this.layer.replaceChildren();this.layer.hidden=true;
      this.container.classList.remove('dimension-compact');
      this.image.classList.toggle('dimension-external-image',Boolean(this.data&&mode===3));
      if(!this.data)return;
      this.layer.dataset.mode=String(mode);
      this.lines=node('svg',{class:'dimension-leaders','aria-hidden':'true'});this.layer.append(this.lines);
      this.tooltip=document.createElement('div');this.tooltip.className='dimension-tooltip';this.tooltip.setAttribute('role','tooltip');this.tooltip.hidden=true;this.tooltip.id='dimension-tooltip-'+MayfairContact.randomId();this.layer.append(this.tooltip);
      this.targets=this.data.rooms.map((room,index)=>{
        const button=document.createElement(mode===2?'button':'div');button.className=mode===2?'dimension-dot':'dimension-callout';
        if(mode===2){
          button.type='button';button.setAttribute('aria-label',room.label+' dimensions');button.setAttribute('aria-expanded','false');
          button.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch')this.show(room,button);});
          button.addEventListener('pointerleave',()=>{if(this.pinned!==button)this.hide();});
          button.addEventListener('focus',()=>this.show(room,button));button.addEventListener('blur',()=>{this.pinned=null;this.hide();});
          button.addEventListener('click',event=>{event.stopPropagation();if(this.pinned===button){this.pinned=null;this.hide();}else{this.pinned=button;this.show(room,button);}});
          button.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();this.pinned=null;this.hide();}});
          button.style.animationDelay=(index%5)*.22+'s';
        }else {
          const indexLabel=document.createElement('span');indexLabel.className='dimension-room-index';indexLabel.textContent=String(index+1);
          button.append(indexLabel,annotation(room));
        }
        this.layer.append(button);return {room,button};
      });
      if(mode===2){
        this.hint=document.createElement('p');this.hint.className='dimension-hint';this.hint.textContent='Hover or tap a dot to see room dimensions';this.layer.append(this.hint);
      }
      this.layout();
    }
    hide(){if(!this.tooltip)return;this.tooltip.hidden=true;for(const {button}of this.targets){button.removeAttribute('aria-describedby');if(mode===2)button.setAttribute('aria-expanded','false');}}
    show(room,button){
      this.hide();this.tooltip.replaceChildren(annotation(room));this.tooltip.hidden=false;button.setAttribute('aria-describedby',this.tooltip.id);button.setAttribute('aria-expanded','true');
      const x=parseFloat(button.style.left),y=parseFloat(button.style.top),w=this.layer.clientWidth;
      const tooltipWidth=Math.min(230,w-16);this.tooltip.style.width=tooltipWidth+'px';
      this.tooltip.style.left=Math.max(8,Math.min(w-tooltipWidth-8,x-tooltipWidth/2))+'px';
      const height=this.tooltip.getBoundingClientRect().height;this.tooltip.style.top=Math.max(8,y-height-20>8?y-height-20:y+22)+'px';
    }
    layout(){
      if(!this.data||!this.image.complete||!this.image.naturalWidth||this.image.hidden)return;
      const compact=mode===3&&(matchMedia(mobileLayoutQuery).matches||(window.innerHeight<700&&this.data.rooms.length>12));
      this.container.classList.toggle('dimension-compact',compact);
      const rows=Math.ceil(this.data.rooms.length/2),listHeight=rows*60+8;
      this.container.style.setProperty('--dimension-list-height',listHeight+'px');
      const outer=this.container.getBoundingClientRect(),rect=this.image.getBoundingClientRect(),css=getComputedStyle(this.image);
      const pl=parseFloat(css.paddingLeft)||0,pr=parseFloat(css.paddingRight)||0,pt=parseFloat(css.paddingTop)||0,pb=parseFloat(css.paddingBottom)||0;
      const scale=Math.min((rect.width-pl-pr)/this.image.naturalWidth,(rect.height-pt-pb)/this.image.naturalHeight);
      if(scale<=0)return;
      const iw=this.image.naturalWidth*scale,ih=this.image.naturalHeight*scale,ix=pl+(rect.width-pl-pr-iw)/2,iy=pt+(rect.height-pt-pb-ih)/2;
      Object.assign(this.layer.style,{left:rect.left-outer.left+'px',top:rect.top-outer.top+'px',width:rect.width+'px',height:rect.height+'px'});this.layer.hidden=false;
      this.lines.replaceChildren();this.lines.setAttribute('viewBox',`0 0 ${rect.width} ${rect.height}`);
      if(mode===2){for(const {room,button}of this.targets)Object.assign(button.style,{left:ix+room.x*iw+'px',top:iy+room.y*ih+'px'});}
      else if(compact){
        this.targets.forEach(({room,button},index)=>{
          const column=index%2,row=Math.floor(index/2),width=(rect.width-18)/2;
          Object.assign(button.style,{left:6+column*(width+6)+'px',top:rect.height-(this.container.matches('.gallery-visual')?72:12)-listHeight+row*60+'px',width:width+'px',height:'56px'});
          const x=ix+room.x*iw,y=iy+room.y*ih;
          this.lines.append(node('circle',{cx:x,cy:y,r:9}));
          const label=node('text',{x,y:y+3.5,'text-anchor':'middle'});label.textContent=String(index+1);this.lines.append(label);
        });
      }else{
        const sorted=this.targets.slice().sort((a,b)=>a.room.x-b.room.x),half=Math.ceil(sorted.length/2);
        for(const [side,group]of [[0,sorted.slice(0,half)],[1,sorted.slice(half)]]){
          group.sort((a,b)=>a.room.y-b.room.y);const width=Math.min(150,Math.max(76,rect.width*.18)),step=(rect.height-190)/Math.max(group.length,1),height=Math.min(60,step-5);
          group.forEach(({room,button},index)=>{const x=side?rect.width-width-6:6,y=70+step*(index+.5),ax=ix+room.x*iw,ay=iy+room.y*ih;
            Object.assign(button.style,{left:x+'px',top:y-height/2+'px',width:width+'px',height:height+'px'});
            const end=side?x:x+width;this.lines.append(node('path',{d:`M${ax} ${ay} L${end+(side?-8:8)} ${y} L${end} ${y}`}));this.lines.append(node('circle',{cx:ax,cy:ay,r:3}));
          });
        }
      }
      if(this.pinned){const entry=this.targets.find(x=>x.button===this.pinned);if(entry)this.show(entry.room,entry.button);}
    }
    destroy(){this.resize.disconnect();window.removeEventListener('resize',this.onResize);this.image.removeEventListener('load',this.onLoad);this.image.removeEventListener('error',this.onError);this.layer.remove();}
  }
  let board;
  function update(source){board??=new Board(document.querySelector('.gallery-visual'),document.querySelector('#gallery-hero'));board.update(source);}
  function openFullscreen(north){
    if(!board?.data)return false;
    const dialog=document.createElement('dialog');dialog.className='dimension-fullscreen';dialog.setAttribute('aria-label','Interactive room dimensions');
    const host=document.createElement('div');host.className='dimension-fullscreen-host';const image=new Image();image.className='dimension-fullscreen-image';image.alt=board.image.alt;host.append(image);
    const close=document.createElement('button');close.type='button';close.className='mobile-image-close';close.textContent='×';close.setAttribute('aria-label','Close dimensions');close.addEventListener('click',()=>dialog.close());dialog.append(host,close);
    if(north&&!north.hidden){const compass=north.cloneNode(true);compass.removeAttribute('id');compass.classList.add('dimension-fullscreen-north');dialog.append(compass);}
    document.body.append(dialog);const enlarged=new Board(host,image);image.src=board.image.src;enlarged.update(board.source);dialog.addEventListener('close',()=>{enlarged.destroy();dialog.remove();},{once:true});dialog.showModal();close.focus();return true;
  }
  return {mode,sourceFor,update,openFullscreen};
})();
