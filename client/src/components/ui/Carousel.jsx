import { Children, useCallback, useEffect, useId, useRef, useState } from "react";
import "./Carousel.scss";

const Reach=120;

const Reduced=()=>Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

const Carousel=({Label,children,className=""})=>{
  const TrackRef=useRef(null);
  const TrackId=useId();
  const [Edges,SetEdges]=useState({Start:true,End:true});
  const [Near,SetNear]=useState(false);
  const Items=Children.toArray(children);
  const Sync=useCallback(()=>{
    const Track=TrackRef.current;
    if(!Track)return;
    SetEdges({Start:Track.scrollLeft<=2,End:Track.scrollLeft+Track.clientWidth>=Track.scrollWidth-2});
  },[]);
  useEffect(()=>{
    const Track=TrackRef.current;
    if(!Track)return;
    Sync();
    const Observer=typeof ResizeObserver==="function"?new ResizeObserver(Sync):null;
    Observer?.observe(Track);
    window.addEventListener("resize",Sync);
    return()=>{
      Observer?.disconnect();
      window.removeEventListener("resize",Sync);
    };
  },[Sync,Items.length]);
  useEffect(()=>{
    if(!window.matchMedia?.("(hover: hover) and (pointer: fine)").matches)return;
    let Frame=0;
    const HandleMove=(Event)=>{
      if(Frame)return;
      const {clientX,clientY}=Event;
      Frame=requestAnimationFrame(()=>{
        Frame=0;
        const Track=TrackRef.current;
        if(!Track)return;
        const Box=Track.getBoundingClientRect();
        const Dx=Math.max(Box.left-clientX,0,clientX-Box.right);
        const Dy=Math.max(Box.top-clientY,0,clientY-Box.bottom);
        SetNear(Math.hypot(Dx,Dy)<=Reach);
      });
    };
    const HandleLeave=()=>SetNear(false);
    window.addEventListener("pointermove",HandleMove,{passive:true});
    document.documentElement.addEventListener("pointerleave",HandleLeave);
    return()=>{
      if(Frame)cancelAnimationFrame(Frame);
      window.removeEventListener("pointermove",HandleMove);
      document.documentElement.removeEventListener("pointerleave",HandleLeave);
    };
  },[]);
  const Step=()=>{
    const Track=TrackRef.current;
    const First=Track?.firstElementChild;
    if(!Track||!First)return 0;
    const Gap=parseFloat(getComputedStyle(Track).columnGap)||0;
    return First.getBoundingClientRect().width+Gap;
  };
  const ScrollBy=(Distance)=>{
    const Track=TrackRef.current;
    if(!Track||!Distance)return;
    Track.scrollBy({left:Distance,behavior:Reduced()?"auto":"smooth"});
  };
  const Page=(Direction)=>{
    const Track=TrackRef.current;
    const Card=Step();
    if(!Track||!Card)return;
    const Gap=parseFloat(getComputedStyle(Track).columnGap)||0;
    ScrollBy(Direction*Math.max(1,Math.floor((Track.clientWidth+Gap+1)/Card))*Card);
  };
  const HandleKey=(Event)=>{
    const Track=TrackRef.current;
    if(!Track||Event.target!==Track)return;
    const Keys={ArrowRight:()=>ScrollBy(Step()),ArrowLeft:()=>ScrollBy(-Step()),PageDown:()=>Page(1),PageUp:()=>Page(-1),Home:()=>ScrollBy(-Track.scrollLeft),End:()=>ScrollBy(Track.scrollWidth-Track.clientWidth-Track.scrollLeft)};
    const Action=Keys[Event.key];
    if(!Action)return;
    Event.preventDefault();
    Action();
  };
  return(
    <div className={`Carousel${Near?" Near":""} ${className}`.trim()} role="region" aria-roledescription="carousel" aria-label={Label}>
      <button type="button" className="CarouselNav Prev" onClick={()=>Page(-1)} disabled={Edges.Start} aria-controls={TrackId} aria-label="Previous">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M11 4.5L6.5 9l4.5 4.5" /></svg>
      </button>
      <button type="button" className="CarouselNav Next" onClick={()=>Page(1)} disabled={Edges.End} aria-controls={TrackId} aria-label="Next">
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M7 4.5L11.5 9 7 13.5" /></svg>
      </button>
      <ul id={TrackId} ref={TrackRef} className="CarouselTrack" tabIndex={0} onScroll={Sync} onKeyDown={HandleKey} aria-label={`${Label}. Use the left and right arrow keys to browse.`}>
        {Items.map((Item,Index)=>(
          <li key={Item.key??Index} aria-roledescription="slide" aria-label={`${Index+1} of ${Items.length}`}>{Item}</li>
        ))}
      </ul>
    </div>
  );
};

export default Carousel;
