'use strict';

window.MayfairDimensions = (() => {
  let desktopMode = [1,2,3].includes(dimensionDisplayMode) ? dimensionDisplayMode : 1;
  const mobile = matchMedia(mobileLayoutQuery);
  const currentMode = () => mobile.matches ? 1 : desktopMode;
  const ns='http://www.w3.org/2000/svg';
  const node=(tag,attributes={})=>{const el=document.createElementNS(ns,tag);for(const [key,value]of Object.entries(attributes))el.setAttribute(key,value);return el;};
  const filename=source=>source.startsWith('assets/dimensions/') ? source.slice('assets/dimensions/'.length) : null;
  const metadata=source=>dimensionRoomData[filename(source)];
  function sourceFor(source){const data=metadata(source);return currentMode()!==1&&data ? 'assets/top/'+data.top : source;}
  function annotation(room,includeLabel=true){
    const text=document.createElement('span');text.className='dimension-annotation';
    if(includeLabel){const label=document.createElement('span');label.className='dimension-room-name';label.textContent=room.label;text.append(label);}
    const size=document.createElement('span');size.className='dimension-room-size';size.textContent=room.dimensions;
    text.append(size);return text;
  }
  // Summed alpha lets us find empty space, including courtyards and recesses,
  // without reading the full-resolution image on each resize.
  function planMask(image){
    const canvas=document.createElement('canvas');
    const w=canvas.width=240,h=canvas.height=Math.round(w*image.naturalHeight/image.naturalWidth);
    const context=canvas.getContext('2d');
    context.drawImage(image,0,0,w,h);
    const pixels=context.getImageData(0,0,w,h).data;
    const stride=w+1,sum=new Uint32Array(stride*(h+1));
    for(let y=1;y<=h;y++){
      let row=0;
      for(let x=1;x<=w;x++){
        row+=pixels[((y-1)*w+x-1)*4+3];
        sum[y*stride+x]=sum[(y-1)*stride+x]+row;
      }
    }
    const col=x=>Math.max(0,Math.min(w,Math.round(x*w)));
    const line=y=>Math.max(0,Math.min(h,Math.round(y*h)))*stride;
    return (x,y,width,height)=>{
      const l=col(x),r=col(x+width),t=line(y),b=line(y+height);
      return (sum[b+r]-sum[b+l]-sum[t+r]+sum[t+l])/(255*w*h*width*height);
    };
  }

  const sides=[['up',0,-1],['down',0,1],['left',-1,0],['right',1,0]];
  const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
  function placeTag(point,points,placed,rect,compass,mask,ix,iy,iw,ih){
    const {x,y,width,height,radius}=point;
    let best;
    const step=rect.width<500?8:14;
    for(const [side,dx,dy] of sides){
      const span=dx?height:width;
      const preferredShift=point.side===side ? point.roomOffset : 0;
      const shifts=[0,-.2,.2,-.4,.4,-.75,.75,-1.15,1.15];
      if(preferredShift)shifts.unshift(preferredShift);
      for(const shift of shifts){
        for(let gap=radius+10;gap<Math.max(180,iw*.44);gap+=step){
          const cx=x+dx*(gap+width/2)+Math.abs(dy)*shift*span;
          const cy=y+dy*(gap+height/2)+Math.abs(dx)*shift*span;
          const left=clamp(cx-width/2,6,rect.width-width-6);
          const top=clamp(cy-height/2,6,rect.height-height-rect.footer);
          const right=left+width,bottom=top+height;
          if((dx<0&&right>x-radius-6)||(dx>0&&left<x+radius+6)||
             (dy<0&&bottom>y-radius-6)||(dy>0&&top<y+radius+6))break;
          if(compass&&left+rect.left<compass.right+8&&top+rect.top<compass.bottom+8)continue;
          const endX=dx?(dx>0?left:right):clamp(x,left+6,right-6);
          const endY=dy?(dy>0?top:bottom):clamp(y,top+5,bottom-5);
          const length=Math.hypot(endX-x,endY-y);
          let score=length+Math.abs(shift-preferredShift)*span*(preferredShift?1.5:.55);
          if(point.side&&point.side!==side)score+=180;
          if(best&&score>=best.score)continue;
          score+=mask((left-6-ix)/iw,(top-6-iy)/ih,(width+12)/iw,(height+12)/ih)*650;
          for(const p of points){
            if(p.x>left-radius-3&&p.x<right+radius+3&&p.y>top-radius-3&&p.y<bottom+radius+3)score+=5000;
            if(p===point)continue;
            const t=clamp(((p.x-x)*(endX-x)+(p.y-y)*(endY-y))/(length*length),0,1);
            if(Math.hypot(x+t*(endX-x)-p.x,y+t*(endY-y)-p.y)<radius+3)score+=350;
          }
          for(const prior of placed){
            const overlapX=Math.min(right,prior.right)-Math.max(left,prior.left);
            const overlapY=Math.min(bottom,prior.bottom)-Math.max(top,prior.top);
            if(overlapX>0&&overlapY>0)score+=10000+overlapX*overlapY;
            else if(overlapX>-6&&overlapY>-6)score+=150;
            if(hitsBox(x,y,endX,endY,prior)||hitsBox(prior.x,prior.y,prior.endX,prior.endY,{left,right,top,bottom}))score+=800;
          }
          if(!best||score<best.score)best={left,top,right,bottom,score,x,y,endX,endY};
        }
      }
    }
    return best;
  }

  function hitsBox(x,y,endX,endY,box){
    // Clip the leader against the horizontal and vertical extents of the tag.
    const dx=endX-x||1e-6,dy=endY-y||1e-6;
    const a=(box.left-x)/dx,b=(box.right-x)/dx,c=(box.top-y)/dy,d=(box.bottom-y)/dy;
    return Math.max(0,Math.min(a,b),Math.min(c,d))<=Math.min(1,Math.max(a,b),Math.max(c,d));
  }

  class Board {
    constructor(container,image){
      this.container=container;this.image=image;this.layer=document.createElement('div');this.layer.className='dimension-layer';this.layer.hidden=true;container.append(this.layer);
      this.onLoad=()=>this.layout();image.addEventListener('load',this.onLoad);this.onError=()=>{this.layer.hidden=true;};image.addEventListener('error',this.onError);
      this.resize=new ResizeObserver(()=>this.layout());this.resize.observe(image);this.resize.observe(container);
      this.title=container.parentElement.querySelector('.project-title');
      if(this.title)this.resize.observe(this.title);
      this.onResize=()=>this.layout();window.addEventListener('resize',this.onResize);
    }
    update(source){
      const mode=currentMode();
      this.mode=mode;
      this.mask=null;
      this.source=source;this.data=mode===1?null:metadata(source);this.pinned=null;this.layer.replaceChildren();this.layer.hidden=true;
      this.image.classList.toggle('dimension-external-image',Boolean(this.data&&mode===3));
      this.image.style.removeProperty('--dimension-footer');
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
      const mode=this.mode;
      if(!metadata(this.source??'')||!this.image.complete||!this.image.naturalWidth||this.image.hidden)return;
      const outer=this.container.getBoundingClientRect(),rect=this.image.getBoundingClientRect(),css=getComputedStyle(this.image);
      if(!rect.width||!rect.height)return;
      // Reserve the actual title block, including wrapped unit and variant names.
      const title=this.title?.getBoundingClientRect();
      const clearance=clamp(rect.height*.05,18,48);
      const footer=title?.height?clamp(rect.bottom-title.top+clearance,6,rect.height-120):6;
      if(title?.height)this.image.style.setProperty('--dimension-footer',footer+'px');
      else this.image.style.removeProperty('--dimension-footer');
      if(!this.data)return;
      const pl=parseFloat(css.paddingLeft)||0,pr=parseFloat(css.paddingRight)||0,pt=parseFloat(css.paddingTop)||0,pb=parseFloat(css.paddingBottom)||0;
      const scale=Math.min((rect.width-pl-pr)/this.image.naturalWidth,(rect.height-pt-pb)/this.image.naturalHeight);
      if(scale<=0)return;
      const iw=this.image.naturalWidth*scale,ih=this.image.naturalHeight*scale,ix=pl+(rect.width-pl-pr-iw)/2,iy=pt+(rect.height-pt-pb-ih)/2;
      Object.assign(this.layer.style,{left:rect.left-outer.left+'px',top:rect.top-outer.top+'px',width:rect.width+'px',height:rect.height+'px'});
      if(mode===2){
        this.targets.forEach(({room,button})=>Object.assign(button.style,{left:ix+room.x*iw+'px',top:iy+room.y*ih+'px'}));
      }else if(mode===3){
        this.lines.replaceChildren();this.lines.setAttribute('viewBox',`0 0 ${rect.width} ${rect.height}`);
        // Measure all labels together before writing positions.
        this.layer.style.visibility='hidden';
        this.layer.hidden=false;
        const compass=this.container.parentElement.querySelector('.unit-north:not([hidden])')?.getBoundingClientRect();
        const bounds={left:rect.left,top:rect.top,width:rect.width,height:rect.height,footer};
        const points=this.targets.map(({room,marker,tag},index)=>({
          marker,tag,x:ix+room.x*iw,y:iy+room.y*ih,side:this.data.tagSides?.[index],
          roomOffset:room.tagOffset??0,
          width:tag.offsetWidth,height:tag.offsetHeight,radius:marker.offsetWidth/2
        }));
        this.mask??=planMask(this.image);
        const placed=[];
        for(const point of points){
          const position=placeTag(point,points,placed,bounds,compass,this.mask,ix,iy,iw,ih);
          const {left,top,endX,endY}=position;
          Object.assign(point.tag.style,{left:left+'px',top:top+'px'});
          Object.assign(point.marker.style,{left:point.x+'px',top:point.y+'px'});
          placed.push(position);
          this.lines.append(node('path',{class:'dimension-static-leader',d:`M${point.x} ${point.y} L${endX} ${endY}`}));
        }
        this.layer.style.visibility='';
      }
      this.layer.hidden=false;
      if(this.pinned){const entry=this.targets.find(x=>x.button===this.pinned);if(entry)this.show(entry.room,entry.button);}
    }
    destroy(){this.resize.disconnect();window.removeEventListener('resize',this.onResize);this.image.removeEventListener('load',this.onLoad);this.image.removeEventListener('error',this.onError);this.layer.remove();}
  }
  let board;
  function update(source){board??=new Board(document.querySelector('.gallery-visual'),document.querySelector('#gallery-hero'));board.update(source);}
  function openFullscreen(north){
    if(mobile.matches||!board?.data)return false;
    const dialog=document.createElement('dialog');dialog.className='dimension-fullscreen';dialog.setAttribute('aria-label','Interactive room dimensions');
    const host=document.createElement('div');host.className='dimension-fullscreen-host';const image=new Image();image.className='dimension-fullscreen-image';image.alt=board.image.alt;host.append(image);
    const close=document.createElement('button');close.type='button';close.className='mobile-image-close';close.textContent='×';close.setAttribute('aria-label','Close dimensions');close.addEventListener('click',()=>dialog.close());dialog.append(host,close);
    if(north&&!north.hidden){const compass=north.cloneNode(true);compass.removeAttribute('id');compass.classList.add('dimension-fullscreen-north');dialog.append(compass);}
    document.body.append(dialog);const enlarged=new Board(host,image);image.src=board.image.src;enlarged.update(board.source);dialog.addEventListener('close',()=>{enlarged.destroy();dialog.remove();},{once:true});dialog.showModal();close.focus();return true;
  }
  function setDesktopMode(value){
    if(![1,2,3].includes(value)||desktopMode===value)return;
    desktopMode=value;
    if(!mobile.matches&&board?.source&&metadata(board.source)){
      board.image.src=sourceFor(board.source);
      board.update(board.source);
    }
  }
  return {get mode(){return currentMode();},sourceFor,update,openFullscreen,setDesktopMode};
})();
