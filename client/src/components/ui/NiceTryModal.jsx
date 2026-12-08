import { useCallback, useEffect, useRef, useState } from "react";
import { NiceTryEvent } from "../../utils/axiosFetch";
import "./NiceTryModal.scss";

const Lines=[
  "Bold move: a 2015 SQL injection on a 2026 platform. Every query here is parameterized. Your string is just a string.",
  "' OR 1=1? Vintage. We'd put it in a museum, but the museum is parameterized too.",
  "Plot twist: you just became our unpaid QA tester. The attempt is logged. Thanks for the free pen test.",
  "You brought a single quote. We brought stored procedures, least privilege and a sense of humor.",
  "Access denied, and honestly a little disappointed. The Hunt board pays real money for real skills."
];
const Cooldown=60000;
const Focusable="button,[href],input,select,textarea,[tabindex]:not([tabindex='-1'])";

const NiceTryModal=()=>{
  const [Line,SetLine]=useState(null);
  const LastShown=useRef(0);
  const CardRef=useRef(null);
  const ButtonRef=useRef(null);
  const PrevFocus=useRef(null);
  const Close=useCallback(()=>{
    SetLine(null);
    try{PrevFocus.current?.focus?.();}catch{PrevFocus.current=null;}
  },[]);
  useEffect(()=>{
    const HandleNiceTry=()=>{
      const Now=Date.now();
      if(Now-LastShown.current<Cooldown)return;
      LastShown.current=Now;
      PrevFocus.current=document.activeElement;
      SetLine(Lines[Math.floor(Math.random()*Lines.length)]);
    };
    window.addEventListener(NiceTryEvent,HandleNiceTry);
    return()=>window.removeEventListener(NiceTryEvent,HandleNiceTry);
  },[]);
  useEffect(()=>{
    if(!Line)return undefined;
    ButtonRef.current?.focus();
    const HandleKey=(Event)=>{
      if(Event.key==="Escape"){
        Event.preventDefault();
        Close();
        return;
      }
      if(Event.key!=="Tab")return;
      const Items=Array.from(CardRef.current?.querySelectorAll(Focusable)||[]);
      if(!Items.length){
        Event.preventDefault();
        return;
      }
      const First=Items[0];
      const Last=Items[Items.length-1];
      if(Event.shiftKey&&(document.activeElement===First||!CardRef.current.contains(document.activeElement))){
        Event.preventDefault();
        Last.focus();
      }else if(!Event.shiftKey&&(document.activeElement===Last||!CardRef.current.contains(document.activeElement))){
        Event.preventDefault();
        First.focus();
      }
    };
    document.addEventListener("keydown",HandleKey);
    return()=>document.removeEventListener("keydown",HandleKey);
  },[Line,Close]);
  if(!Line)return null;
  return(
    <div className="NiceTryOverlay" onMouseDown={(Event)=>{if(Event.target===Event.currentTarget)Close();}}>
      <div className="NiceTryCard" ref={CardRef} role="alertdialog" aria-modal="true" aria-labelledby="NiceTryTitle" aria-describedby="NiceTryLine">
        <h2 id="NiceTryTitle">Nice try.</h2>
        <p id="NiceTryLine">{Line}</p>
        <button type="button" ref={ButtonRef} onClick={Close}>Fine, I'll behave</button>
      </div>
    </div>
  );
};

export default NiceTryModal;
