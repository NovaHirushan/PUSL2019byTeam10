import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useIsFetching } from "@tanstack/react-query";

const FirstShow=2000;
const RouteShow=900;
const FadeTime=820;
const HoldContext=createContext({Hold:()=>{},Release:()=>{}});

export const PageHold=()=>{
  const {Hold,Release}=useContext(HoldContext);
  useEffect(()=>{
    Hold();
    return Release;
  },[Hold,Release]);
  return null;
};

const PageLoader=({children})=>{
  const {pathname}=useLocation();
  const Fetching=useIsFetching();
  const [Holds,SetHolds]=useState(0);
  const [Phase,SetPhase]=useState("Show");
  const StartedAt=useRef(performance.now());
  const MinShow=useRef(FirstShow);
  const FirstPath=useRef(pathname);
  const Hold=useCallback(()=>SetHolds((Count)=>Count+1),[]);
  const Release=useCallback(()=>SetHolds((Count)=>Math.max(0,Count-1)),[]);
  const Busy=Holds>0||Fetching>0;
  useLayoutEffect(()=>{
    if(FirstPath.current===pathname)return;
    FirstPath.current=null;
    StartedAt.current=performance.now();
    MinShow.current=RouteShow;
    SetPhase("Show");
  },[pathname]);
  useEffect(()=>{
    if(Phase!=="Show"||(Busy&&FirstPath.current===null))return;
    const Wait=Math.max(0,StartedAt.current+MinShow.current-performance.now());
    const Timer=setTimeout(()=>SetPhase("Leave"),Wait);
    return()=>clearTimeout(Timer);
  },[Phase,Busy]);
  useEffect(()=>{
    if(Phase!=="Leave")return;
    const Timer=setTimeout(()=>SetPhase("Gone"),FadeTime);
    return()=>clearTimeout(Timer);
  },[Phase]);
  return(
    <HoldContext.Provider value={{Hold,Release}}>
      {children}
      {Phase!=="Gone"&&(
        <div className={`PageLoader${Phase==="Leave"?" Leave":""}`} role="status" aria-live="polite" aria-label="Loading">
          <span className="Curtain Left" aria-hidden="true" />
          <span className="Curtain Right" aria-hidden="true" />
          <div className="PageLoaderMark">
            <img src="/media/logo.png" alt="" height={96} decoding="async" />
            <span className="PageLoaderSpinner" aria-hidden="true" />
          </div>
        </div>
      )}
    </HoldContext.Provider>
  );
};

export default PageLoader;
