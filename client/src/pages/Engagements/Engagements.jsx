import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { axiosFetch } from "../../utils";
import UserAvatar from "../../components/ui/UserAvatar";
import "./Engagements.scss";

const Tones={
  Info:["open","submitted","shortlisted","in_progress","escrowed","partially_released","under_review","approved"],
  Success:["active","accepted","completed","released","paid","clean","resolved","cleared_false_positive"],
  Warning:["revision_requested","frozen_under_dispute","disputed","restricted","partially_refunded"],
  Danger:["rejected","cancelled","failed","refunded","suspended","banned","infected","confirmed"],
};
export const ToneOf=(Status)=>Object.keys(Tones).find((Tone)=>Tones[Tone].includes(String(Status||"").toLowerCase()))||"";
export const StatusBadge=({Status,Fallback="pending"})=>{
  const Text=String(Status||Fallback);
  return <span className={`Badge ${ToneOf(Text)}`.trim()}>{Text.replace(/_/g," ")}</span>;
};
export const Usd=(Value)=>Number(Value||0).toLocaleString("en-US",{style:"currency",currency:"USD"});
export const DayOf=(Value)=>Value?new Date(Value).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"}):"Not set";

const ActiveStatuses=["pending_requirements","active","disputed"];
const Views=[{Key:"active",Label:"Active"},{Key:"past",Label:"Past"},{Key:"all",Label:"All"}];
const PageSize=100;

const Engagements=()=>{
  const [View,SetView]=useState("active");
  const [Page,SetPage]=useState(1);

  useEffect(()=>{
    window.scrollTo(0,0);
  },[Page]);

  const Query=useQuery({
    queryKey:["engagements",Page],
    keepPreviousData:true,
    queryFn:async()=>{
      const {data}=await axiosFetch.get("/engagements",{params:{Page,PageSize}});
      return Array.isArray(data?.Engagements)?data.Engagements:[];
    }
  });

  const All=Query.data||[];
  const Rows=useMemo(()=>All.filter((Eng)=>{
    const IsActive=ActiveStatuses.includes(String(Eng.EngagementStatus));
    return View==="all"||(View==="active"?IsActive:!IsActive);
  }),[All,View]);
  const Tally=useMemo(()=>({active:All.filter((Eng)=>ActiveStatuses.includes(String(Eng.EngagementStatus))).length,all:All.length}),[All]);

  return(
    <div className="PageShell EngagementList">
      <header className="ListHead">
        <div>
          <h1>Engagements</h1>
          <p>Every Claw order and Hunt award you are part of, as Client or Pouncer. Funds held in escrow until each milestone is accepted.</p>
        </div>
        <div className="ListActions">
          <Link to="/claws" className="BtnSecondary">Explore Claws</Link>
          <Link to="/hunts" className="BtnPrimary">Browse Hunts</Link>
        </div>
      </header>

      <div className="ViewTabs" role="tablist" aria-label="Filter Engagements">
        {Views.map(({Key,Label})=>(
          <button key={Key} type="button" role="tab" aria-selected={View===Key} className={View===Key?"Active":""} onClick={()=>SetView(Key)}>
            {Label}{Key==="active"&&Query.data?` (${Tally.active})`:Key==="past"&&Query.data?` (${Tally.all-Tally.active})`:""}
          </button>
        ))}
      </div>

      {Query.isError&&(
        <div className="Alert" role="alert">
          <span>Engagements could not load. {Query.error?.CleanMessage||"Try again in a moment."}</span>
          <button type="button" className="BtnSecondary" onClick={()=>Query.refetch()} disabled={Query.isFetching}>{Query.isFetching?"Retrying...":"Retry"}</button>
        </div>
      )}

      {Query.isLoading?(
        <ul className="EngagementRows" aria-busy="true" aria-label="Loading Engagements">
          {Array.from({length:4},(_,Idx)=>(
            <li key={Idx} className="Card EngagementRow">
              <span className="Skeleton" style={{width:40,height:40,borderRadius:"50%"}} />
              <span className="Skeleton" style={{width:"60%",height:20}} />
              <span className="Skeleton" style={{width:120,height:20}} />
            </li>
          ))}
        </ul>
      ):!Query.isError&&Rows.length===0?(
        <div className="EmptyState">
          <h3>{View==="past"?"No past Engagements":"No Engagements yet"}</h3>
          <p>{View==="past"?"Completed and cancelled Engagements appear here.":"Order a Claw or win a Hunt to start your first Engagement."}</p>
          <Link to="/claws" className="BtnPrimary">Explore Claws</Link>
        </div>
      ):Rows.length>0&&(
        <ul className="EngagementRows">
          {Rows.map((Eng)=>{
            const IsClient=Eng.MyRole==="client";
            const Counterparty=IsClient?Eng.PouncerName:Eng.ClientName;
            const Kind=String(Eng.Source||"").toLowerCase()==="claw"?"Claw":"Hunt";
            const NeedsFunding=IsClient&&Eng.EngagementStatus==="pending_requirements"&&!Number(Eng.TotalFunded);
            return(
              <li key={Eng.EngagementId}>
                <Link to={`/orders/${Eng.EngagementId}`} className="Card EngagementRow">
                  <UserAvatar Name={Counterparty} Size={40} />
                  <div className="RowMain">
                    <strong>{Kind} Engagement #{Eng.EngagementId}</strong>
                    <small>{IsClient?"Client":"Pouncer"} with {Counterparty||(IsClient?"a Pouncer":"a Client")}{Eng.DueAt?`, due ${DayOf(Eng.DueAt)}`:""}</small>
                  </div>
                  <dl className="RowFigures">
                    <div><dt>Labor</dt><dd className="Num">{Usd(Eng.AgreedLabor)}</dd></div>
                    <div><dt>Compute</dt><dd className="Num">{Usd(Eng.ComputeAmount)}</dd></div>
                    <div><dt>Escrow</dt><dd className="Num">{Eng.EscrowTotal!=null?Usd(Eng.EscrowTotal):"Not funded"}</dd></div>
                  </dl>
                  <div className="RowStatus">
                    <StatusBadge Status={Eng.EngagementStatus} />
                    {NeedsFunding&&<small className="NeedsFunding">Fund escrow to start</small>}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      {(Page>1||All.length===PageSize)&&(
        <nav className="Pager" aria-label="Pages">
          <button type="button" className="BtnSecondary" disabled={Page===1||Query.isFetching} onClick={()=>SetPage((Prev)=>Prev-1)}>Previous</button>
          <small>Page {Page}</small>
          <button type="button" className="BtnSecondary" disabled={All.length<PageSize||Query.isFetching} onClick={()=>SetPage((Prev)=>Prev+1)}>Next</button>
        </nav>
      )}
    </div>
  );
};

export default Engagements;
