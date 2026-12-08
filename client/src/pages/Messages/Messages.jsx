import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useRecoilValue } from "recoil";
import { userState } from "../../atoms";
import { axiosFetch } from "../../utils";
import UserAvatar from "../../components/ui/UserAvatar";
import { StatusBadge } from "../Engagements/Engagements";
import "./Messages.scss";

const SeenKey=(UserId)=>`PouncersSeen:${UserId}`;
const RecentKey=(UserId)=>`PouncersProposalThreads:${UserId}`;
const RecentCap=25;
const ReadStore=(Key,Fallback)=>{
  try{
    const Raw=localStorage.getItem(Key);
    return Raw?JSON.parse(Raw):Fallback;
  }catch{
    return Fallback;
  }
};
const WriteStore=(Key,Value)=>{
  try{localStorage.setItem(Key,JSON.stringify(Value));}catch{return;}
};
export const ThreadKey=(Ctx,Id)=>`${Ctx}:${Id}`;
export const MarkSeen=(UserId,Ctx,Id,MessageId)=>{
  if(!UserId||!MessageId)return;
  const Seen=ReadStore(SeenKey(UserId),{});
  const Prev=Seen[ThreadKey(Ctx,Id)];
  if(Prev&&Prev>=MessageId)return;
  WriteStore(SeenKey(UserId),{...Seen,[ThreadKey(Ctx,Id)]:MessageId});
};
export const RememberProposal=(UserId,Id,Title)=>{
  if(!UserId)return;
  const List=ReadStore(RecentKey(UserId),[]).filter((Row)=>Row&&Row.Id!==Id);
  WriteStore(RecentKey(UserId),[{Id,Title:Title||null},...List].slice(0,RecentCap));
};
export const StampText=(Value)=>{
  if(!Value)return "";
  const Day=new Date(Value);
  if(Number.isNaN(Day.getTime()))return "";
  const Today=new Date();
  if(Day.toDateString()===Today.toDateString())return Day.toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"});
  return Day.toLocaleDateString("en-US",{month:"short",day:"numeric",...(Day.getFullYear()!==Today.getFullYear()?{year:"numeric"}:{})});
};
const Filters=[["all","All"],["engagement","Engagements"],["proposal","Proposals"]];

const InboxSkeleton=()=>(
  <ul className="InboxList" aria-busy="true" aria-label="Loading threads">
    {[0,1,2,3].map((Key)=>(
      <li key={Key} className="Card InboxRow">
        <span className="Skeleton InboxAvatarSk" />
        <div className="InboxBody"><span className="Skeleton" style={{width:"40%"}} /><span className="Skeleton" style={{width:"75%"}} /></div>
      </li>
    ))}
  </ul>
);

const Messages=()=>{
  const User=useRecoilValue(userState);
  const [Filter,SetFilter]=useState("all");
  const [Recent,SetRecent]=useState([]);
  const [Seen,SetSeen]=useState({});

  useEffect(()=>{window.scrollTo(0,0);},[]);
  useEffect(()=>{
    if(!User?.UserId)return;
    SetRecent(ReadStore(RecentKey(User.UserId),[]).filter((Row)=>Number.isInteger(Row?.Id)&&Row.Id>0));
    SetSeen(ReadStore(SeenKey(User.UserId),{}));
  },[User?.UserId]);

  const EngQuery=useQuery({
    queryKey:["inbox","engagements"],
    queryFn:async()=>{
      const {data}=await axiosFetch.get("/engagements",{params:{PageSize:50}});
      return Array.isArray(data?.Engagements)?data.Engagements:[];
    }
  });
  const Engagements=EngQuery.data||[];

  const Seeds=useMemo(()=>[
    ...Engagements.map((Eng)=>({Ctx:"engagement",Id:Eng.EngagementId,Eng})),
    ...Recent.map((Row)=>({Ctx:"proposal",Id:Row.Id,Title:Row.Title}))
  ],[Engagements,Recent]);

  const Previews=useQueries({
    queries:Seeds.map((Seed)=>({
      queryKey:["thread-preview",Seed.Ctx,Seed.Id],
      queryFn:async()=>(await axiosFetch.get(`/messages/${Seed.Ctx}/${Seed.Id}`,{params:{Limit:1}})).data,
      refetchInterval:20000,
      retry:(Count,Err)=>![400,403,404].includes(Err?.Status)&&Count<1
    }))
  });

  const Threads=Seeds.map((Seed,Idx)=>{
    const Res=Previews[Idx];
    if(Res?.isError&&[400,403,404].includes(Res.error?.Status))return null;
    const Last=Res?.data?.Messages?.[0]||null;
    const Thread=Res?.data?.Thread||null;
    const Mine=Boolean(Last)&&Last.SenderUserId===User?.UserId;
    const SeenId=Seen[ThreadKey(Seed.Ctx,Seed.Id)];
    const Unread=Boolean(Last)&&!Mine&&(!SeenId||Last.MessageId>SeenId);
    let Counterparty;
    if(Seed.Ctx==="engagement"){
      const IsClient=Seed.Eng.MyRole==="client";
      Counterparty={Id:Last&&!Mine?Last.SenderUserId:null,Name:(IsClient?Seed.Eng.PouncerName:Seed.Eng.ClientName)||(IsClient?"Pouncer":"Client")};
    }else{
      Counterparty={Id:Last&&!Mine?Last.SenderUserId:null,Name:Last&&!Mine?Last.SenderName:Thread?.Title||Seed.Title||"Proposal thread"};
    }
    const Title=Seed.Ctx==="engagement"
      ?`${String(Seed.Eng.Source||"").toLowerCase()==="claw"?"Claw":"Hunt"} Engagement #${Seed.Id}`
      :`${Thread?.Title||Seed.Title||"Hunt"} · Proposal #${Seed.Id}`;
    const Held=Last&&["quarantined_dlp","blocked"].includes(Last.Status);
    const Preview=!Last?"No messages yet"
      :Held?"Message held for review"
      :`${Mine?"You: ":""}${String(Last.Body||"").replace(/\s+/g," ")}`;
    return{
      ...Seed,Title,Counterparty,Last,Unread,Held,Preview,
      Loading:Boolean(Res?.isLoading),
      Status:Thread?.Status||Seed.Eng?.EngagementStatus||null,
      IsOpen:Thread?Thread.IsOpen:true,
      Sort:Last?.MessageId||""
    };
  }).filter(Boolean).sort((A,B)=>(A.Sort<B.Sort?1:A.Sort>B.Sort?-1:0));

  const Shown=Threads.filter((Row)=>Filter==="all"||Row.Ctx===Filter);
  const UnreadTally=Threads.filter((Row)=>Row.Unread).length;

  return(
    <div className="PageShell Inbox">
      <header className="InboxHead">
        <div>
          <h1>Messages</h1>
          <p className="InboxSub">{UnreadTally?`${UnreadTally} unread ${UnreadTally===1?"thread":"threads"}`:"Proposal and Engagement threads. Keep contact and payment details on Pouncers so escrow covers your work."}</p>
        </div>
        <div className="InboxFilter" role="tablist" aria-label="Filter threads">
          {Filters.map(([Key,Label])=>(
            <button key={Key} type="button" role="tab" aria-selected={Filter===Key} className={Filter===Key?"On":""} onClick={()=>SetFilter(Key)}>{Label}</button>
          ))}
        </div>
      </header>

      {EngQuery.isLoading?<InboxSkeleton />:EngQuery.isError?(
        <div className="Alert" role="alert">
          <span>{EngQuery.error?.CleanMessage||"Could not load your threads."}</span>
          <button type="button" className="BtnSecondary" onClick={()=>EngQuery.refetch()}>Try again</button>
        </div>
      ):Shown.length===0?(
        <div className="EmptyState">
          <h3>{Filter==="proposal"?"No Proposal threads":Filter==="engagement"?"No Engagement threads":"No conversations yet"}</h3>
          <p>{Filter==="proposal"?"Open a Proposal thread from a Hunt to discuss scope before award.":"Threads appear here once you submit a Proposal or start an Engagement."}</p>
          <Link className="BtnPrimary" to="/hunts">Browse Hunts</Link>
        </div>
      ):(
        <ul className="InboxList">
          {Shown.map((Row)=>(
            <li key={ThreadKey(Row.Ctx,Row.Id)}>
              <Link to={`/message/${Row.Id}?context=${Row.Ctx}`} className={`Card InboxRow${Row.Unread?" Unread":""}`} aria-label={`${Row.Title}${Row.Unread?", unread":""}`}>
                <UserAvatar UserId={Row.Counterparty.Id} Name={Row.Counterparty.Name} Size={44} />
                <div className="InboxBody">
                  <div className="InboxLine">
                    <strong className="InboxName">{Row.Counterparty.Name}</strong>
                    <span className={`Badge ${Row.Ctx==="engagement"?"Info":""}`.trim()}>{Row.Ctx==="engagement"?"Engagement":"Proposal"}</span>
                    <time className="InboxTime" dateTime={Row.Last?.CreatedAt||undefined}>{StampText(Row.Last?.CreatedAt)}</time>
                  </div>
                  <span className="InboxTitle">{Row.Title}</span>
                  {Row.Loading?<span className="Skeleton" style={{width:"60%"}} />:(
                    <span className={`InboxPreview${Row.Held?" Held":""}`}>{Row.Preview}</span>
                  )}
                </div>
                <div className="InboxMeta">
                  {Row.Status&&<StatusBadge Status={Row.Status} />}
                  {!Row.IsOpen&&<span className="Badge">closed</span>}
                  {Row.Unread&&<span className="UnreadDot" aria-hidden="true" />}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default Messages;
