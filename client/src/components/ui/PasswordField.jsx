import { useLayoutEffect, useRef, useState } from "react";

const PasswordField=({className="Input",disabled,...Rest})=>{
  const [Shown,SetShown]=useState(false);
  const InputRef=useRef(null);
  const Caret=useRef(null);
  const Toggle=()=>{
    const Node=InputRef.current;
    Caret.current=Node&&document.activeElement===Node?[Node.selectionStart,Node.selectionEnd,Node.selectionDirection]:null;
    SetShown((Prev)=>!Prev);
  };
  useLayoutEffect(()=>{
    const Node=InputRef.current;
    const Saved=Caret.current;
    Caret.current=null;
    if(!Node||!Saved)return;
    try{
      Node.focus();
      Node.setSelectionRange(...Saved);
    }catch(Err){
      console.error(`PasswordField caret restore failed: ${Err.message}`);
    }
  },[Shown]);
  return(
    <div className="PasswordField">
      <input {...Rest} ref={InputRef} type={Shown?"text":"password"} className={className} disabled={disabled} spellCheck={false} autoCapitalize="off" />
      <button type="button" className="PasswordToggle" onMouseDown={(Event)=>Event.preventDefault()} onClick={Toggle} aria-pressed={Shown} aria-controls={Rest.id} disabled={disabled}>{Shown?"Hide":"Show"}</button>
    </div>
  );
};

export default PasswordField;
