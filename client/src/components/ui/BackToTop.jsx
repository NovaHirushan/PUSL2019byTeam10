import { useEffect, useState } from "react";

const Threshold=600;

const BackToTop=()=>{
  const [Visible,SetVisible]=useState(false);
  useEffect(()=>{
    const HandleScroll=()=>SetVisible(window.scrollY>Threshold);
    HandleScroll();
    window.addEventListener("scroll",HandleScroll,{passive:true});
    return()=>window.removeEventListener("scroll",HandleScroll);
  },[]);
  const HandleClick=()=>{
    const Reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    try{
      window.scrollTo({top:0,behavior:Reduced?"auto":"smooth"});
    }catch{
      window.scrollTo(0,0);
    }
  };
  return(
    <button type="button" className={`BackToTop${Visible?" Visible":""}`} onClick={HandleClick} aria-label="Back to top" tabIndex={Visible?0:-1} aria-hidden={!Visible}>
      <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false"><path d="M9 14V4M4.5 8.5L9 4l4.5 4.5" /></svg>
    </button>
  );
};

export default BackToTop;
