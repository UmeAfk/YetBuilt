'use strict';

window.MayfairDimensions = (() => {
  const mode = [1,2,3].includes(dimensionDisplayMode) ? dimensionDisplayMode : 1;
  const ns='http://www.w3.org/2000/svg';
  const node=(tag,attributes={})=>{const el=document.createElementNS(ns,tag);for(const [key,value]of Object.entries(attributes))el.setAttribute(key,value);return el;};
  const filename=source=>source.startsWith('assets/dimensions/') ? source.slice('assets/dimensions/'.length) : null;
  const metadata=source=>dimensionRoomData[filename(source)];
  function sourceFor(source){const data=metadata(source);return mode!==1&&data ? 'assets/top/'+data.top : source;}
  function annotation(room,includeLabel=true){
    const text=document.createElement('span');text.className='dimension-annotation';
    if(includeLabel){const label=document.createElement('span');label.className='dimension-room-name';label.textContent=room.label;text.append(label);}
    const size=document.createElement('span');size.className='dimension-room-size';size.textContent=room.dimensions;
    text.append(size);return text;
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
      this.image.classList.toggle('dimension-external-image',Boolean(this.data&&mode===3));
      if(!this.data)return;
      this.layer.dataset.mode=String(mode);
      if(mode===3){this.lines=node('svg',{class:'dimension-leaders','aria-hidden':'true'});this.layer.append(this.lines);}
      if(mode===2){this.tooltip=document.createElement('div');this.tooltip.className='dimension-tooltip';this.tooltip.setAttribute('role','tooltip');this.tooltip.hidden=true;this.tooltip.id='dimension-tooltip-'+MayfairContact.randomId();this.layer.append(this.tooltip);}
      this.targets=this.data.rooms.map((room,index)=>{
        if(mode===3){
          const marker=document.createElement('span');marker.className='dimension-dot-numbered';marker.setAttribute('aria-hidden','true');marker.textContent=String(index+1);
          const tag=document.createElement('div');tag.className='dimension-callout dimension-static-tag';tag.append(annotation(room,false));
          this.layer.append(tag,marker);return {room,marker,tag};
        }
        const button=document.createElement('button');button.className='dimension-dot';
        if(mode===2){
          button.type='button';button.setAttribute('aria-label',room.label+' dimensions');button.setAttribute('aria-expanded','false');
          button.addEventListener('pointerenter',event=>{if(event.pointerType!=='touch')this.show(room,button);});
          button.addEventListener('pointerleave',()=>{if(this.pinned!==button)this.hide();});
          button.addEventListener('focus',()=>this.show(room,button));button.addEventListener('blur',()=>{this.pinned=null;this.hide();});
          button.addEventListener('click',event=>{event.stopPropagation();if(this.pinned===button){this.pinned=null;this.hide();}else{this.pinned=button;this.show(room,button);}});
          button.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();this.pinned=null;this.hide();}});
          button.style.animationDelay=(index%5)*.22+'s';
        }
        this.layer.append(button);return {room,button};
      });
      if(mode===2){
        this.hint=document.createElement('p');this.hint.className='dimension-hint';this.hint.textContent='Hover or tap a dot to see room dimensions';this.layer.append(this.hint);
      }
      this.layout();
    }
    hide(){if(!this.tooltip)return;this.tooltip.hidden=true;for(const {button}of this.targets){button.removeAttribute('aria-describedby');button.setAttribute('aria-expanded','false');}}
    show(room,button){
      this.hide();this.tooltip.replaceChildren(annotation(room));this.tooltip.hidden=false;button.setAttribute('aria-describedby',this.tooltip.id);button.setAttribute('aria-expanded','true');
      const x=parseFloat(button.style.left),y=parseFloat(button.style.top),w=this.layer.clientWidth;
      const tooltipWidth=Math.min(230,w-16);this.tooltip.style.width=tooltipWidth+'px';
      this.tooltip.style.left=Math.max(8,Math.min(w-tooltipWidth-8,x-tooltipWidth/2))+'px';
      const height=this.tooltip.getBoundingClientRect().height;this.tooltip.style.top=Math.max(8,y-height-20>8?y-height-20:y+22)+'px';
    }
    layout(){
      if(!this.data||!this.image.complete||!this.image.naturalWidth||this.image.hidden)return;
      const outer=this.container.getBoundingClientRect(),rect=this.image.getBoundingClientRect(),css=getComputedStyle(this.image);
      const pl=parseFloat(css.paddingLeft)||0,pr=parseFloat(css.paddingRight)||0,pt=parseFloat(css.paddingTop)||0,pb=parseFloat(css.paddingBottom)||0;
      const scale=Math.min((rect.width-pl-pr)/this.image.naturalWidth,(rect.height-pt-pb)/this.image.naturalHeight);
      if(scale<=0)return;
      const iw=this.image.naturalWidth*scale,ih=this.image.naturalHeight*scale,ix=pl+(rect.width-pl-pr-iw)/2,iy=pt+(rect.height-pt-pb-ih)/2;
      Object.assign(this.layer.style,{left:rect.left-outer.left+'px',top:rect.top-outer.top+'px',width:rect.width+'px',height:rect.height+'px'});
      if(mode===2){
        this.targets.forEach(({room,button})=>Object.assign(button.style,{left:ix+room.x*iw+'px',top:iy+room.y*ih+'px'}));
      }else if(mode===3){
        this.lines.replaceChildren();this.lines.setAttribute('viewBox',`0 0 ${rect.width} ${rect.height}`);
        const placed=[];
        const compass=this.container.parentElement.querySelector('.unit-north:not([hidden])')?.getBoundingClientRect();
        const points=this.targets.map(({room,marker,tag})=>({room,marker,tag,x:ix+room.x*iw,y:iy+room.y*ih}));
        for(const point of points){
          const {room,marker,tag}=point;
          const width=Math.max(100,Math.min(156,room.dimensions.length*6.4+28)),height=32;
          tag.style.width=width+'px';
          const candidates=[];
          for(let lane=0;lane<3;lane++)for(const offset of [0,-.55,.55,-1,1]){
            const top=Math.max(6,point.y-height-30-lane*22);
            // The compass is in the gallery or beside the image in the fullscreen dialog.
            const minLeft=compass && rect.top+top<compass.bottom+8 ? compass.right-rect.left+8 : 6;
            const left=Math.max(minLeft,Math.min(rect.width-width-6,point.x+offset*width-width/2));
            let score=Math.abs(left+width/2-point.x)+lane*24+Math.abs(offset)*10;
            for(const prior of placed){
              const overlapW=Math.max(0,Math.min(left+width,prior.left+prior.width)-Math.max(left,prior.left));
              const overlapH=Math.max(0,Math.min(top+height,prior.top+prior.height)-Math.max(top,prior.top));
              score+=overlapW*overlapH*20;
            }
            for(const other of points)if(other!==point&&other.x>left-12&&other.x<left+width+12&&other.y>top-12&&other.y<top+height+12)score+=100000;
            candidates.push({left,top,width,height,score});
          }
          candidates.sort((a,b)=>a.score-b.score);const position=candidates[0];
          Object.assign(tag.style,{left:position.left+'px',top:position.top+'px'});
          Object.assign(marker.style,{left:point.x+'px',top:point.y+'px'});
          placed.push(position);
          const startX=Math.max(position.left+10,Math.min(position.left+position.width-10,point.x));
          this.lines.append(node('path',{class:'dimension-static-leader',d:`M${startX} ${position.top+height} L${point.x} ${point.y-14}`}));
        }
      }
      this.layer.hidden=false;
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
